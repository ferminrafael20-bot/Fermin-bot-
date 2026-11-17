import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { EXPENSE_CATEGORY_LABEL, Expense, ExpenseCategory } from '@/types';
import Modal from '@/components/Modal';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function today(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

const EMPTY_FORM = {
  category: 'otro' as ExpenseCategory,
  description: '',
  amount: 0,
  date: today(),
};

const EMPTY_CANCHA_FORM = {
  pricePerCourt: 0,
  courtsUsed: 1,
  daysUsed: 1,
  date: today(),
};

export default function GastosPage() {
  const [month, setMonth] = useState(currentMonth());
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [showCanchaForm, setShowCanchaForm] = useState(false);
  const [canchaForm, setCanchaForm] = useState(EMPTY_CANCHA_FORM);
  const [savingCancha, setSavingCancha] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'expenses'), where('month', '==', month));
    const unsubscribe = onSnapshot(q, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense));
      items.sort((a, b) => (a.date < b.date ? 1 : -1));
      setExpenses(items);
      setLoading(false);
    });
    return unsubscribe;
  }, [month]);

  const total = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);
  const totalsByCategory = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const e of expenses) {
      totals[e.category] = (totals[e.category] ?? 0) + e.amount;
    }
    return totals;
  }, [expenses]);

  const canchaTotal = canchaForm.pricePerCourt * canchaForm.courtsUsed * canchaForm.daysUsed;

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, date: today() });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDoc(collection(db, 'expenses'), {
        ...form,
        month: form.date.slice(0, 7),
        createdAt: Date.now(),
      });
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCancha = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCancha(true);
    try {
      await addDoc(collection(db, 'expenses'), {
        category: 'canchas' as ExpenseCategory,
        description: `${canchaForm.courtsUsed} cancha(s) x ${canchaForm.daysUsed} dia(s) x $${canchaForm.pricePerCourt.toLocaleString('es-CL')}`,
        amount: canchaTotal,
        date: canchaForm.date,
        month: canchaForm.date.slice(0, 7),
        createdAt: Date.now(),
      });
      setShowCanchaForm(false);
      setCanchaForm(EMPTY_CANCHA_FORM);
    } finally {
      setSavingCancha(false);
    }
  };

  const handleDelete = async (expense: Expense) => {
    if (!confirm(`Eliminar el gasto "${expense.description}"?`)) return;
    await deleteDoc(doc(db, 'expenses', expense.id));
  };

  return (
    <div>
      <div className="page-header">
        <h1>Gastos</h1>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Calculadora de canchas del mes</h3>
        <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: -8 }}>
          Completa precio por cancha, cuantas canchas usas y cuantos dias del mes, y calcula el
          gasto total automaticamente.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '1 1 140px' }}>
            <label>Precio por cancha (CLP/dia)</label>
            <input
              type="number"
              min={0}
              value={canchaForm.pricePerCourt}
              onChange={(e) => setCanchaForm({ ...canchaForm, pricePerCourt: Number(e.target.value) })}
            />
          </div>
          <div className="field" style={{ flex: '1 1 100px' }}>
            <label>Canchas a usar</label>
            <input
              type="number"
              min={1}
              value={canchaForm.courtsUsed}
              onChange={(e) => setCanchaForm({ ...canchaForm, courtsUsed: Number(e.target.value) })}
            />
          </div>
          <div className="field" style={{ flex: '1 1 100px' }}>
            <label>Dias del mes</label>
            <input
              type="number"
              min={1}
              max={31}
              value={canchaForm.daysUsed}
              onChange={(e) => setCanchaForm({ ...canchaForm, daysUsed: Number(e.target.value) })}
            />
          </div>
          <div className="field" style={{ flex: '1 1 140px' }}>
            <label>Fecha del gasto</label>
            <input
              type="date"
              value={canchaForm.date}
              onChange={(e) => setCanchaForm({ ...canchaForm, date: e.target.value })}
            />
          </div>
        </div>
        <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-primary)' }}>
          Total: ${canchaTotal.toLocaleString('es-CL')}
        </p>
        <button className="btn" onClick={() => setShowCanchaForm(true)}>Registrar este gasto</button>
      </div>

      <div className="page-header" style={{ marginTop: 8 }}>
        <h2 style={{ fontSize: 16, margin: 0 }}>Gastos de {month}</h2>
        <button className="btn" onClick={openCreate}>+ Nuevo gasto</button>
      </div>

      <div className="card">
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 8 }}>
          {Object.entries(totalsByCategory).map(([category, amount]) => (
            <span key={category} className="badge badge-open">
              {EXPENSE_CATEGORY_LABEL[category as ExpenseCategory]}: ${amount.toLocaleString('es-CL')}
            </span>
          ))}
        </div>
        <p style={{ fontSize: 18, fontWeight: 700, marginBottom: 0 }}>
          Total del mes: ${total.toLocaleString('es-CL')}
        </p>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <p style={{ padding: 20 }}>Cargando...</p>
        ) : expenses.length === 0 ? (
          <p className="empty-state">No hay gastos registrados para este mes.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Categoria</th>
                <th>Descripcion</th>
                <th>Monto</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.date}</td>
                  <td>{EXPENSE_CATEGORY_LABEL[expense.category]}</td>
                  <td>{expense.description}</td>
                  <td>${expense.amount.toLocaleString('es-CL')}</td>
                  <td>
                    <button className="btn-danger btn" onClick={() => handleDelete(expense)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <Modal title="Nuevo gasto" onClose={() => setShowForm(false)}>
          <form onSubmit={handleSave}>
            <div className="field">
              <label>Categoria</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
              >
                {Object.entries(EXPENSE_CATEGORY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Descripcion</label>
              <input
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div className="field" style={{ flex: 1 }}>
                <label>Monto (CLP)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>Fecha</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
            </div>
            <button className="btn" type="submit" disabled={saving} style={{ width: '100%', marginTop: 8 }}>
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </form>
        </Modal>
      )}

      {showCanchaForm && (
        <Modal title="Confirmar gasto de canchas" onClose={() => setShowCanchaForm(false)}>
          <form onSubmit={handleSaveCancha}>
            <p>
              Se va a registrar un gasto de <strong>${canchaTotal.toLocaleString('es-CL')}</strong> en la
              categoria "Canchas" con fecha {canchaForm.date}.
            </p>
            <button className="btn" type="submit" disabled={savingCancha} style={{ width: '100%' }}>
              {savingCancha ? 'Guardando...' : 'Confirmar'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
