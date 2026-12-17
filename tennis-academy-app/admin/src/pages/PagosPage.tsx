import React, { useEffect, useState } from 'react';
import { collection, doc, getDoc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { Payment, PaymentStatus } from '@/types';
import { refundPayment } from '@/services/api';

interface Row extends Payment {
  userName?: string;
}

const STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Pendiente',
  authorized: 'Aprobado',
  failed: 'Rechazado',
  refunded: 'Reembolsado',
};

const STATUS_BADGE: Record<PaymentStatus, string> = {
  pending: 'badge-pending',
  authorized: 'badge-confirmed',
  failed: 'badge-cancelled',
  refunded: 'badge-cancelled',
};

const PURPOSE_LABEL: Record<Payment['purpose'], string> = {
  class: 'Clase individual',
  group: 'Grupo de entrenamiento',
  store: 'Producto tienda',
  subscription: 'Suscripcion',
  subscriptionChange: 'Cambio de plan',
  classPackage: 'Paquete de clases',
  tournament: 'Inscripcion a torneo',
};

export default function PagosPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<PaymentStatus | 'all'>('all');
  const [refundingId, setRefundingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, async (snap) => {
      const payments = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Payment));
      const enriched = await Promise.all(
        payments.map(async (payment) => {
          const userSnap = await getDoc(doc(db, 'users', payment.userId));
          return {
            ...payment,
            userName: userSnap.exists() ? (userSnap.data() as any).name : payment.userId,
          } as Row;
        })
      );
      setRows(enriched);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleRefund = async (row: Row) => {
    if (!confirm(`Reembolsar el pago de ${row.userName} por $${row.amount.toLocaleString('es-CL')}?`)) return;
    setRefundingId(row.id);
    try {
      await refundPayment({ paymentId: row.id });
    } catch (err: any) {
      alert(err?.message ?? 'No se pudo reembolsar el pago.');
    } finally {
      setRefundingId(null);
    }
  };

  const visibleRows = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  return (
    <div>
      <div className="page-header">
        <h1>Pagos</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value as PaymentStatus | 'all')}>
          <option value="all">Todos</option>
          <option value="pending">Pendientes</option>
          <option value="authorized">Aprobados</option>
          <option value="failed">Rechazados</option>
          <option value="refunded">Reembolsados</option>
        </select>
      </div>
      <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: -8 }}>
        El reembolso se hace a traves de Mercado Pago con el mismo medio de pago que uso el alumno,
        y libera el cupo, la membresia de grupo o la suscripcion segun corresponda.
      </p>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <p style={{ padding: 20 }}>Cargando...</p>
        ) : visibleRows.length === 0 ? (
          <p className="empty-state">No hay pagos para este filtro.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Alumno</th>
                <th>Concepto</th>
                <th>Monto</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.userName}</td>
                  <td>{PURPOSE_LABEL[row.purpose] ?? row.purpose}</td>
                  <td>${row.amount.toLocaleString('es-CL')}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                  </td>
                  <td>
                    {row.status === 'authorized' && (
                      <button
                        className="btn-danger btn"
                        disabled={refundingId === row.id}
                        onClick={() => handleRefund(row)}
                      >
                        {refundingId === row.id ? 'Reembolsando...' : 'Reembolsar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
