import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/firebase/config';
import { Booking, ClassSlot, GroupAttendanceRecord, TrainingGroup } from '@/types';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

interface StudentRow {
  uid: string;
  name: string;
}

async function fetchStudentNames(uids: string[]): Promise<StudentRow[]> {
  const rows = await Promise.all(
    uids.map(async (uid) => {
      const snap = await getDoc(doc(db, 'users', uid));
      return { uid, name: snap.exists() ? (snap.data() as any).name ?? uid : uid };
    })
  );
  return rows;
}

function ParticularesAttendance() {
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [bookings, setBookings] = useState<(Booking & { studentName: string })[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'classSlots'), orderBy('date', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setSlots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClassSlot)));
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!selectedSlotId) {
      setBookings([]);
      return;
    }
    setLoadingStudents(true);
    const q = query(collection(db, 'bookings'), where('slotId', '==', selectedSlotId));
    const unsubscribe = onSnapshot(q, async (snap) => {
      const relevant = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Booking))
        .filter((b) => b.status === 'confirmed' || b.status === 'moved');
      const names = await fetchStudentNames(relevant.map((b) => b.userId));
      const nameByUid = new Map(names.map((n) => [n.uid, n.name]));
      setBookings(relevant.map((b) => ({ ...b, studentName: nameByUid.get(b.userId) ?? b.userId })));
      setLoadingStudents(false);
    });
    return unsubscribe;
  }, [selectedSlotId]);

  const selectedSlot = slots.find((s) => s.id === selectedSlotId);

  const handleToggle = async (bookingId: string, attended: boolean) => {
    await updateDoc(doc(db, 'bookings', bookingId), { attended });
  };

  return (
    <div>
      <div className="field" style={{ maxWidth: 420 }}>
        <label>Clase particular</label>
        <select value={selectedSlotId} onChange={(e) => setSelectedSlotId(e.target.value)}>
          <option value="">Selecciona una clase</option>
          {slots.map((slot) => (
            <option key={slot.id} value={slot.id}>
              {slot.date} · {slot.startTime}-{slot.endTime} · {slot.title} ({slot.coachName})
            </option>
          ))}
        </select>
      </div>

      {selectedSlot && (
        <div className="card" style={{ padding: 0, marginTop: 16 }}>
          {loadingStudents ? (
            <p style={{ padding: 20 }}>Cargando alumnos...</p>
          ) : bookings.length === 0 ? (
            <p className="empty-state">No hay alumnos confirmados en esta clase.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Alumno</th>
                  <th>Asistio</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td>{b.studentName}</td>
                    <td>
                      <input
                        type="checkbox"
                        checked={!!b.attended}
                        onChange={(e) => handleToggle(b.id, e.target.checked)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

function GrupalesAttendance() {
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [date, setDate] = useState(today());
  const [students, setStudents] = useState<(StudentRow & { present: boolean })[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [monthlyRecords, setMonthlyRecords] = useState<GroupAttendanceRecord[]>([]);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'trainingGroups'), (snap) => {
      setGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TrainingGroup)));
    });
    return unsubscribe;
  }, []);

  // Trae todos los registros de asistencia de este grupo (sin filtrar por fecha en la
  // consulta, para no depender de un indice compuesto groupId+date) y filtra el mes
  // en el cliente, asi se puede armar el resumen "cuantas clases llevo cada alumno".
  useEffect(() => {
    if (!selectedGroupId) {
      setMonthlyRecords([]);
      return;
    }
    const q = query(collection(db, 'groupAttendance'), where('groupId', '==', selectedGroupId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMonthlyRecords(snap.docs.map((d) => ({ id: d.id, ...d.data() } as GroupAttendanceRecord)));
    });
    return unsubscribe;
  }, [selectedGroupId]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  useEffect(() => {
    if (!selectedGroup) {
      setStudents([]);
      return;
    }
    let cancelled = false;
    setLoadingStudents(true);
    (async () => {
      const names = await fetchStudentNames(selectedGroup.memberIds);
      const withAttendance = await Promise.all(
        names.map(async (n) => {
          const attendanceId = `${selectedGroup.id}_${date}_${n.uid}`;
          const snap = await getDoc(doc(db, 'groupAttendance', attendanceId));
          return { ...n, present: snap.exists() ? !!(snap.data() as any).present : false };
        })
      );
      if (!cancelled) {
        setStudents(withAttendance);
        setLoadingStudents(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedGroup, date]);

  const month = date.slice(0, 7);
  const monthlySummary = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>();
    for (const record of monthlyRecords) {
      if (!record.present || record.date.slice(0, 7) !== month) continue;
      const entry = counts.get(record.studentId) ?? { name: record.studentName, count: 0 };
      entry.count += 1;
      counts.set(record.studentId, entry);
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [monthlyRecords, month]);

  const handleToggle = async (student: StudentRow, present: boolean) => {
    if (!selectedGroup) return;
    const attendanceId = `${selectedGroup.id}_${date}_${student.uid}`;
    await setDoc(
      doc(db, 'groupAttendance', attendanceId),
      {
        groupId: selectedGroup.id,
        groupName: selectedGroup.name,
        date,
        studentId: student.uid,
        studentName: student.name,
        present,
        createdAt: Date.now(),
      },
      { merge: true }
    );
    setStudents((prev) => prev.map((s) => (s.uid === student.uid ? { ...s, present } : s)));
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '1 1 260px' }}>
          <label>Grupo</label>
          <select value={selectedGroupId} onChange={(e) => setSelectedGroupId(e.target.value)}>
            <option value="">Selecciona un grupo</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name} ({g.schedule})</option>
            ))}
          </select>
        </div>
        <div className="field" style={{ flex: '0 1 180px' }}>
          <label>Fecha</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {selectedGroup && (
        <div className="card" style={{ padding: 0, marginTop: 16 }}>
          {loadingStudents ? (
            <p style={{ padding: 20 }}>Cargando alumnos...</p>
          ) : students.length === 0 ? (
            <p className="empty-state">Este grupo todavia no tiene alumnos anotados.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Alumno</th>
                  <th>Presente</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.uid}>
                    <td>{s.name}</td>
                    <td>
                      <input
                        type="checkbox"
                        checked={s.present}
                        onChange={(e) => handleToggle(s, e.target.checked)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {selectedGroup && monthlySummary.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>Clases tomadas en {month} (para cobrar por asistencia)</h3>
          <table>
            <thead>
              <tr>
                <th>Alumno</th>
                <th>Clases a las que asistio</th>
              </tr>
            </thead>
            <tbody>
              {monthlySummary.map((row) => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td>{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AsistenciaPage() {
  const [tab, setTab] = useState<'particulares' | 'grupales'>('particulares');

  return (
    <div>
      <div className="page-header">
        <h1>Asistencia</h1>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button
          className={tab === 'particulares' ? 'btn' : 'btn-secondary btn'}
          onClick={() => setTab('particulares')}
        >
          Clases particulares
        </button>
        <button
          className={tab === 'grupales' ? 'btn' : 'btn-secondary btn'}
          onClick={() => setTab('grupales')}
        >
          Clases grupales
        </button>
      </div>
      {tab === 'particulares' ? <ParticularesAttendance /> : <GrupalesAttendance />}
    </div>
  );
}
