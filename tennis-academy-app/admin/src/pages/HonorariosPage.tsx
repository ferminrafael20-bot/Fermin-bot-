import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { Coach, ClassSlot, TrainingGroup } from '@/types';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export interface CoachPayroll {
  coach: Coach;
  classesGiven: number;
  classesPay: number;
  groupsAssigned: number;
  groupsPay: number;
  salary: number;
  total: number;
}

export function computePayroll(
  coaches: Coach[],
  slots: ClassSlot[],
  groups: TrainingGroup[],
  month: string
): CoachPayroll[] {
  return coaches
    .filter((c) => c.active)
    .map((coach) => {
      const classesGiven = slots.filter(
        (s) => s.coachId === coach.id && s.date.slice(0, 7) === month && s.status !== 'cancelled'
      ).length;
      const groupsAssigned = groups.filter((g) => g.coachId === coach.id).length;
      const salary = coach.monthlySalary ?? 0;
      const classesPay = classesGiven * (coach.ratePerClass ?? 0);
      const groupsPay = groupsAssigned * (coach.ratePerGroupMonthly ?? 0);
      return {
        coach,
        classesGiven,
        classesPay,
        groupsAssigned,
        groupsPay,
        salary,
        total: salary + classesPay + groupsPay,
      };
    });
}

export function usePayrollData(month: string) {
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let pending = 3;
    const done = () => {
      pending -= 1;
      if (pending === 0) setLoading(false);
    };
    const unsubCoaches = onSnapshot(collection(db, 'coaches'), (snap) => {
      setCoaches(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Coach)));
      done();
    });
    const unsubSlots = onSnapshot(collection(db, 'classSlots'), (snap) => {
      setSlots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClassSlot)));
      done();
    });
    const unsubGroups = onSnapshot(collection(db, 'trainingGroups'), (snap) => {
      setGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TrainingGroup)));
      done();
    });
    return () => {
      unsubCoaches();
      unsubSlots();
      unsubGroups();
    };
  }, []);

  const payroll = useMemo(() => computePayroll(coaches, slots, groups, month), [coaches, slots, groups, month]);

  return { payroll, loading };
}

export default function HonorariosPage() {
  const [month, setMonth] = useState(currentMonth());
  const { payroll, loading } = usePayrollData(month);

  const totalPayroll = useMemo(() => payroll.reduce((sum, p) => sum + p.total, 0), [payroll]);

  return (
    <div>
      <div className="page-header">
        <h1>Honorarios profesores</h1>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: -8 }}>
        El sueldo fijo, el pago por clase particular y el pago por grupo asignado se configuran en
        "Profesores". El total de cada profesor se calcula solo con las clases particulares que
        tengan fecha dentro del mes elegido.
      </p>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <p style={{ padding: 20 }}>Cargando...</p>
        ) : payroll.length === 0 ? (
          <p className="empty-state">No hay profesores activos registrados.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Profesor</th>
                <th>Sueldo fijo</th>
                <th>Clases particulares</th>
                <th>Pago particulares</th>
                <th>Grupos asignados</th>
                <th>Pago grupos</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {payroll.map((row) => (
                <tr key={row.coach.id}>
                  <td>{row.coach.name}</td>
                  <td>${row.salary.toLocaleString('es-CL')}</td>
                  <td>{row.classesGiven}</td>
                  <td>${row.classesPay.toLocaleString('es-CL')}</td>
                  <td>{row.groupsAssigned}</td>
                  <td>${row.groupsPay.toLocaleString('es-CL')}</td>
                  <td style={{ fontWeight: 700 }}>${row.total.toLocaleString('es-CL')}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6} style={{ fontWeight: 700, textAlign: 'right' }}>Total honorarios del mes</td>
                <td style={{ fontWeight: 700 }}>${totalPayroll.toLocaleString('es-CL')}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
}
