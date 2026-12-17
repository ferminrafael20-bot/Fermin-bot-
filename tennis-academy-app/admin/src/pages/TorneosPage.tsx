import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { Level, Tournament, TournamentStatus } from '@/types';
import { generateTournamentGroups } from '@/services/api';
import Modal from '@/components/Modal';

const EMPTY_FORM = {
  name: '',
  level: 'principiante' as Level,
  description: '',
  registrationFee: 0,
  registrationDeadline: '',
  maxParticipants: 0,
  groupSize: 4,
};

const STATUS_LABEL: Record<TournamentStatus, string> = {
  open: 'Inscripciones abiertas',
  groups_generated: 'Grupos generados',
  completed: 'Finalizado',
  cancelled: 'Cancelado',
};

const STATUS_BADGE: Record<TournamentStatus, string> = {
  open: 'badge-pending',
  groups_generated: 'badge-confirmed',
  completed: 'badge-confirmed',
  cancelled: 'badge-cancelled',
};

// datetime-local no tiene zona horaria -- se interpreta en la hora local del navegador,
// que para la academia es la hora de Chile, asi que alcanza con Date.parse directo.
function toInputValue(epochMs: number) {
  if (!epochMs) return '';
  const d = new Date(epochMs - new Date(epochMs).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export default function TorneosPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Tournament | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'tournaments'), (snap) => {
      setTournaments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (tournament: Tournament) => {
    setEditing(tournament);
    setForm({
      name: tournament.name,
      level: tournament.level,
      description: tournament.description ?? '',
      registrationFee: tournament.registrationFee,
      registrationDeadline: toInputValue(tournament.registrationDeadline),
      maxParticipants: tournament.maxParticipants ?? 0,
      groupSize: tournament.groupSize,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const deadline = new Date(form.registrationDeadline).getTime();
    if (!deadline || Number.isNaN(deadline)) {
      alert('Ingresa una fecha limite de inscripcion valida.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name,
        level: form.level,
        description: form.description,
        registrationFee: form.registrationFee,
        registrationDeadline: deadline,
        maxParticipants: form.maxParticipants > 0 ? form.maxParticipants : null,
        groupSize: form.groupSize,
      };
      if (editing) {
        await updateDoc(doc(db, 'tournaments', editing.id), payload);
      } else {
        await addDoc(collection(db, 'tournaments'), {
          ...payload,
          status: 'open',
          participantIds: [],
          pendingHolds: {},
          createdAt: serverTimestamp(),
        });
      }
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tournament: Tournament) => {
    if (tournament.participantIds.length > 0) {
      alert('No puedes eliminar un torneo con inscritos. Cancelalo en vez de eliminarlo.');
      return;
    }
    if (!confirm(`Eliminar el torneo "${tournament.name}"?`)) return;
    await deleteDoc(doc(db, 'tournaments', tournament.id));
  };

  const handleCancel = async (tournament: Tournament) => {
    if (!confirm(`Cancelar el torneo "${tournament.name}"? Los inscritos ya pagados hay que reembolsarlos a mano desde "Pagos".`)) return;
    await updateDoc(doc(db, 'tournaments', tournament.id), { status: 'cancelled' });
  };

  const handleGenerateGroups = async (tournament: Tournament) => {
    if (!confirm(`Generar los grupos de "${tournament.name}" con los ${tournament.participantIds.length} inscritos confirmados? No se podra deshacer.`)) return;
    setGeneratingId(tournament.id);
    try {
      await generateTournamentGroups({ tournamentId: tournament.id });
    } catch (err: any) {
      alert(err?.message ?? 'No se pudieron generar los grupos.');
    } finally {
      setGeneratingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Torneos</h1>
        <button className="btn" onClick={openCreate}>+ Nuevo torneo</button>
      </div>
      <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: -8 }}>
        Formato todos-contra-todos por grupos. El alumno paga la inscripcion via Mercado Pago al anotarse;
        una vez cerrado el plazo, genera los grupos y despues carga los resultados desde el detalle de cada torneo.
      </p>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <p style={{ padding: 20 }}>Cargando...</p>
        ) : tournaments.length === 0 ? (
          <p className="empty-state">Aun no hay torneos creados.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Torneo</th>
                <th>Cierre de inscripcion</th>
                <th>Inscritos</th>
                <th>Inscripcion</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tournaments.map((tournament) => (
                <tr key={tournament.id}>
                  <td>
                    <Link to={`/torneos/${tournament.id}`}>{tournament.name}</Link>{' '}
                    <span style={{ color: 'var(--color-text-muted)' }}>({tournament.level})</span>
                  </td>
                  <td>{new Date(tournament.registrationDeadline).toLocaleString('es-CL')}</td>
                  <td>
                    {tournament.participantIds.length}
                    {tournament.maxParticipants ? `/${tournament.maxParticipants}` : ''}
                  </td>
                  <td>${tournament.registrationFee.toLocaleString('es-CL')}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[tournament.status]}`}>{STATUS_LABEL[tournament.status]}</span>
                  </td>
                  <td style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {tournament.status === 'open' && (
                      <button
                        className="btn-secondary btn"
                        disabled={generatingId === tournament.id}
                        onClick={() => handleGenerateGroups(tournament)}
                      >
                        {generatingId === tournament.id ? 'Generando...' : 'Generar grupos'}
                      </button>
                    )}
                    {tournament.status === 'open' && (
                      <button className="btn-secondary btn" onClick={() => openEdit(tournament)}>Editar</button>
                    )}
                    {tournament.status !== 'cancelled' && (
                      <button className="btn-danger btn" onClick={() => handleCancel(tournament)}>Cancelar</button>
                    )}
                    {tournament.participantIds.length === 0 && (
                      <button className="btn-danger btn" onClick={() => handleDelete(tournament)}>Eliminar</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <Modal title={editing ? 'Editar torneo' : 'Nuevo torneo'} onClose={() => setShowForm(false)}>
          <form onSubmit={handleSave}>
            <div className="field">
              <label>Nombre del torneo</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Nivel</label>
              <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level })}>
                <option value="principiante">Principiante</option>
                <option value="intermedio">Intermedio</option>
                <option value="avanzado">Avanzado</option>
              </select>
            </div>
            <div className="field">
              <label>Descripcion (opcional)</label>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div className="field" style={{ flex: 1 }}>
                <label>Inscripcion (CLP)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.registrationFee}
                  onChange={(e) => setForm({ ...form, registrationFee: Number(e.target.value) })}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>Cupo maximo (0 = sin limite)</label>
                <input
                  type="number"
                  min={0}
                  value={form.maxParticipants}
                  onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div className="field" style={{ flex: 1 }}>
                <label>Cierre de inscripcion</label>
                <input
                  type="datetime-local"
                  required
                  value={form.registrationDeadline}
                  onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>Jugadores por grupo</label>
                <input
                  type="number"
                  min={3}
                  required
                  value={form.groupSize}
                  onChange={(e) => setForm({ ...form, groupSize: Number(e.target.value) })}
                />
              </div>
            </div>
            <button className="btn" type="submit" disabled={saving} style={{ width: '100%', marginTop: 8 }}>
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
