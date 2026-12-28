import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { Tournament, TournamentGroup, TournamentMatch } from '@/types';
import { recordMatchResult } from '@/services/api';

export default function TorneoDetallePage() {
  const { id } = useParams<{ id: string }>();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [groups, setGroups] = useState<TournamentGroup[]>([]);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [playerNames, setPlayerNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [scores, setScores] = useState<Record<string, { scoreA: string; scoreB: string }>>({});
  const [savingMatchId, setSavingMatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const unsubTournament = onSnapshot(doc(db, 'tournaments', id), (snap) => {
      setTournament(snap.exists() ? ({ id: snap.id, ...snap.data() } as Tournament) : null);
      setLoading(false);
    });
    const unsubGroups = onSnapshot(collection(db, 'tournaments', id, 'groups'), (snap) => {
      setGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentGroup)));
    });
    const unsubMatches = onSnapshot(collection(db, 'tournaments', id, 'matches'), (snap) => {
      setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentMatch)));
    });
    return () => {
      unsubTournament();
      unsubGroups();
      unsubMatches();
    };
  }, [id]);

  useEffect(() => {
    const allPlayerIds = new Set<string>();
    groups.forEach((g) => g.playerIds.forEach((p) => allPlayerIds.add(p)));
    const missing = [...allPlayerIds].filter((uid) => !(uid in playerNames));
    if (missing.length === 0) return;

    (async () => {
      const entries = await Promise.all(
        missing.map(async (uid) => {
          const snap = await getDoc(doc(db, 'users', uid));
          return [uid, snap.exists() ? (snap.data() as any).name : uid] as const;
        })
      );
      setPlayerNames((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    })();
  }, [groups, playerNames]);

  const handleSaveScore = async (match: TournamentMatch) => {
    if (!id) return;
    const entry = scores[match.id];
    const scoreA = Number(entry?.scoreA ?? match.scoreA ?? '');
    const scoreB = Number(entry?.scoreB ?? match.scoreB ?? '');
    if (Number.isNaN(scoreA) || Number.isNaN(scoreB) || scoreA === scoreB) {
      alert('Ingresa un resultado valido (los sets de cada jugador, sin empate).');
      return;
    }
    setSavingMatchId(match.id);
    try {
      await recordMatchResult({ tournamentId: id, matchId: match.id, scoreA, scoreB });
    } catch (err: any) {
      alert(err?.message ?? 'No se pudo guardar el resultado.');
    } finally {
      setSavingMatchId(null);
    }
  };

  const name = (uid: string) => playerNames[uid] ?? uid;

  if (loading) return <p style={{ padding: 20 }}>Cargando...</p>;
  if (!tournament) return <p className="empty-state">Torneo no encontrado.</p>;

  return (
    <div>
      <div className="page-header">
        <h1>{tournament.name}</h1>
        <Link to="/torneos" className="btn-secondary btn">Volver a torneos</Link>
      </div>

      {groups.length === 0 ? (
        <p className="empty-state">
          Todavia no se generaron los grupos. Volve a "Torneos" y toca "Generar grupos" cuando el plazo de
          inscripcion haya cerrado.
        </p>
      ) : (
        groups.map((group) => {
          const groupMatches = matches.filter((m) => m.groupId === group.id);
          const standingsRows = group.playerIds
            .map((playerId) => ({ playerId, ...(group.standings?.[playerId] ?? { played: 0, won: 0, lost: 0, setsWon: 0, setsLost: 0, points: 0 }) }))
            .sort((a, b) => b.points - a.points || (b.setsWon - b.setsLost) - (a.setsWon - a.setsLost));

          return (
            <div key={group.id} className="card" style={{ marginBottom: 20 }}>
              <h2 style={{ marginTop: 0 }}>{group.name}</h2>

              <table style={{ marginBottom: 20 }}>
                <thead>
                  <tr>
                    <th>Jugador</th>
                    <th>PJ</th>
                    <th>G</th>
                    <th>P</th>
                    <th>Sets</th>
                    <th>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {standingsRows.map((row) => (
                    <tr key={row.playerId}>
                      <td>{name(row.playerId)}</td>
                      <td>{row.played}</td>
                      <td>{row.won}</td>
                      <td>{row.lost}</td>
                      <td>{row.setsWon}-{row.setsLost}</td>
                      <td>{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <table>
                <thead>
                  <tr>
                    <th>Partido</th>
                    <th>Resultado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {groupMatches.map((match) => (
                    <tr key={match.id}>
                      <td>{name(match.playerAId)} vs {name(match.playerBId)}</td>
                      <td style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="number"
                          min={0}
                          style={{ width: 50 }}
                          value={scores[match.id]?.scoreA ?? match.scoreA ?? ''}
                          onChange={(e) =>
                            setScores({ ...scores, [match.id]: { scoreA: e.target.value, scoreB: scores[match.id]?.scoreB ?? String(match.scoreB ?? '') } })
                          }
                        />
                        <span>-</span>
                        <input
                          type="number"
                          min={0}
                          style={{ width: 50 }}
                          value={scores[match.id]?.scoreB ?? match.scoreB ?? ''}
                          onChange={(e) =>
                            setScores({ ...scores, [match.id]: { scoreB: e.target.value, scoreA: scores[match.id]?.scoreA ?? String(match.scoreA ?? '') } })
                          }
                        />
                      </td>
                      <td>
                        <button
                          className="btn-secondary btn"
                          disabled={savingMatchId === match.id}
                          onClick={() => handleSaveScore(match)}
                        >
                          {savingMatchId === match.id ? 'Guardando...' : match.status === 'completed' ? 'Corregir' : 'Guardar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })
      )}
    </div>
  );
}
