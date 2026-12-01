import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { db } from '@/firebase/config';
import { EXPENSE_CATEGORY_LABEL, Expense, ExpenseCategory } from '@/types';
import { usePayrollData } from '@/pages/HonorariosPage';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function previousMonth(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 2, 1); // m es 1-indexado; -2 retrocede un mes
  return date.toISOString().slice(0, 7);
}

function useExpensesForMonth(month: string) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'expenses'), where('month', '==', month));
    const unsubscribe = onSnapshot(q, (snap) => {
      setExpenses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense)));
      setLoading(false);
    });
    return unsubscribe;
  }, [month]);

  return { expenses, loading };
}

function totalsByCategory(expenses: Expense[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const e of expenses) {
    totals[e.category] = (totals[e.category] ?? 0) + e.amount;
  }
  return totals;
}

function buildRecommendation(
  currentTotals: Record<string, number>,
  previousTotals: Record<string, number>
): string {
  const entries = Object.entries(currentTotals);
  if (entries.length === 0) return 'No hay gastos registrados este mes todavia.';

  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
  const [topCategory, topAmount] = entries.sort((a, b) => b[1] - a[1])[0];
  const topLabel = EXPENSE_CATEGORY_LABEL[topCategory as ExpenseCategory];
  const topShare = total > 0 ? Math.round((topAmount / total) * 100) : 0;

  let text = `El mayor gasto del mes fue en "${topLabel}": $${topAmount.toLocaleString('es-CL')} (${topShare}% del gasto total). `;

  const prevAmount = previousTotals[topCategory];
  if (prevAmount && prevAmount > 0) {
    const change = Math.round(((topAmount - prevAmount) / prevAmount) * 100);
    if (change > 10) {
      text += `Subio un ${change}% respecto al mes anterior -- conviene revisar si se puede reducir ahi.`;
    } else if (change < -10) {
      text += `Bajo un ${Math.abs(change)}% respecto al mes anterior, buen trabajo.`;
    } else {
      text += 'Se mantuvo estable respecto al mes anterior.';
    }
  } else {
    text += 'Vale la pena revisar si ese gasto se puede negociar o reducir.';
  }
  return text;
}

export default function ReporteMensualPage() {
  const [month, setMonth] = useState(currentMonth());
  const { expenses, loading: loadingExpenses } = useExpensesForMonth(month);
  const { expenses: prevExpenses } = useExpensesForMonth(previousMonth(month));
  const { payroll, loading: loadingPayroll } = usePayrollData(month);

  const totalExpenses = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);
  const totalPayroll = useMemo(() => payroll.reduce((sum, p) => sum + p.total, 0), [payroll]);
  const grandTotal = totalExpenses + totalPayroll;

  const currentCatTotals = useMemo(() => totalsByCategory(expenses), [expenses]);
  const prevCatTotals = useMemo(() => totalsByCategory(prevExpenses), [prevExpenses]);
  const recommendation = useMemo(
    () => buildRecommendation(currentCatTotals, prevCatTotals),
    [currentCatTotals, prevCatTotals]
  );

  const loading = loadingExpenses || loadingPayroll;

  const handleDownload = () => {
    const wb = XLSX.utils.book_new();

    const expenseRows = expenses.map((e) => ({
      Fecha: e.date,
      Categoria: EXPENSE_CATEGORY_LABEL[e.category],
      Descripcion: e.description,
      Monto: e.amount,
    }));
    expenseRows.push({ Fecha: '', Categoria: '', Descripcion: 'TOTAL GASTOS', Monto: totalExpenses });
    const wsGastos = XLSX.utils.json_to_sheet(expenseRows);
    XLSX.utils.book_append_sheet(wb, wsGastos, 'Gastos');

    const payrollRows = payroll.map((p) => ({
      Profesor: p.coach.name,
      'Sueldo fijo': p.salary,
      'Clases particulares': p.classesGiven,
      'Pago particulares': p.classesPay,
      'Grupos asignados': p.groupsAssigned,
      'Pago grupos': p.groupsPay,
      Total: p.total,
    }));
    payrollRows.push({
      Profesor: 'TOTAL HONORARIOS',
      'Sueldo fijo': 0,
      'Clases particulares': 0,
      'Pago particulares': 0,
      'Grupos asignados': 0,
      'Pago grupos': 0,
      Total: totalPayroll,
    });
    const wsHonorarios = XLSX.utils.json_to_sheet(payrollRows);
    XLSX.utils.book_append_sheet(wb, wsHonorarios, 'Honorarios');

    const wsResumen = XLSX.utils.json_to_sheet([
      { Concepto: 'Total gastos', Monto: totalExpenses },
      { Concepto: 'Total honorarios', Monto: totalPayroll },
      { Concepto: 'Gran total', Monto: grandTotal },
      { Concepto: 'Recomendacion', Monto: recommendation },
    ]);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

    XLSX.writeFile(wb, `rd-tennis-academy-reporte-${month}.xlsx`);
  };

  return (
    <div>
      <div className="page-header">
        <h1>Reporte mensual</h1>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      {loading ? (
        <p>Cargando...</p>
      ) : (
        <>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Resumen de {month}</h3>
            <p>Total gastos: <strong>${totalExpenses.toLocaleString('es-CL')}</strong></p>
            <p>Total honorarios: <strong>${totalPayroll.toLocaleString('es-CL')}</strong></p>
            <p style={{ fontSize: 18 }}>Gran total: <strong>${grandTotal.toLocaleString('es-CL')}</strong></p>
            <p style={{ color: 'var(--color-primary)', fontWeight: 600 }}>{recommendation}</p>
            <button className="btn" onClick={handleDownload} style={{ marginTop: 8 }}>
              Descargar Excel del mes
            </button>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Gastos por categoria</h3>
            {expenses.length === 0 ? (
              <p className="empty-state">No hay gastos registrados este mes.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Categoria</th>
                    <th>Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(currentCatTotals).map(([category, amount]) => (
                    <tr key={category}>
                      <td>{EXPENSE_CATEGORY_LABEL[category as ExpenseCategory]}</td>
                      <td>${amount.toLocaleString('es-CL')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card" style={{ padding: 0 }}>
            <h3 style={{ margin: '20px 20px 0' }}>Honorarios por profesor</h3>
            {payroll.length === 0 ? (
              <p className="empty-state">No hay profesores activos registrados.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Profesor</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {payroll.map((p) => (
                    <tr key={p.coach.id}>
                      <td>{p.coach.name}</td>
                      <td>${p.total.toLocaleString('es-CL')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
