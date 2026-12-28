import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebaseAdmin';

const HOLD_DURATION_MS = 15 * 60 * 1000; // tiempo para completar el pago antes de liberar el cupo

async function requireCoach(uid: string) {
  const callerSnap = await db.collection('users').doc(uid).get();
  const role = callerSnap.exists ? (callerSnap.data() as any).role : null;
  if (role !== 'admin' && role !== 'coach') {
    throw new HttpsError('permission-denied', 'Solo un administrador o profesor puede hacer esto.');
  }
}

// Anotarse a un torneo retiene el cupo por 15 minutos mientras se completa el pago --
// mismo patron que bookClass/joinTrainingGroup. La app llama a esto y, si responde
// ok, recien ahi llama a createPaymentPreference con purpose: 'tournament'.
export const registerForTournament = onCall<{ tournamentId: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  const { tournamentId } = request.data;
  if (!tournamentId) throw new HttpsError('invalid-argument', 'Falta el id del torneo.');

  const tournamentRef = db.collection('tournaments').doc(tournamentId);

  await db.runTransaction(async (tx) => {
    const tournamentSnap = await tx.get(tournamentRef);
    if (!tournamentSnap.exists) throw new HttpsError('not-found', 'Torneo no encontrado.');
    const tournament = tournamentSnap.data() as any;

    if (tournament.status !== 'open') {
      throw new HttpsError('failed-precondition', 'Las inscripciones de este torneo ya cerraron.');
    }
    if (tournament.registrationDeadline < Date.now()) {
      throw new HttpsError('failed-precondition', 'La fecha limite de inscripcion ya paso.');
    }

    const participantIds: string[] = tournament.participantIds || [];
    const pendingHolds = { ...(tournament.pendingHolds || {}) };
    if (participantIds.includes(uid) || uid in pendingHolds) {
      throw new HttpsError('already-exists', 'Ya estas anotado en este torneo.');
    }

    const takenCount = participantIds.length + Object.keys(pendingHolds).length;
    if (tournament.maxParticipants && takenCount >= tournament.maxParticipants) {
      throw new HttpsError('resource-exhausted', 'No quedan cupos para este torneo.');
    }

    pendingHolds[uid] = { expiresAt: Date.now() + HOLD_DURATION_MS };
    tx.update(tournamentRef, { pendingHolds });
  });

  return { ok: true };
});

// Libera cupos retenidos cuyo pago nunca se completo (mismo patron que
// releaseExpiredHolds en bookings.ts, pero para inscripciones a torneos).
export const releaseExpiredTournamentHolds = onSchedule('every 15 minutes', async () => {
  const now = Date.now();
  const tournamentsSnap = await db.collection('tournaments').where('status', '==', 'open').get();

  for (const tournamentDoc of tournamentsSnap.docs) {
    const tournament = tournamentDoc.data() as any;
    const pendingHolds = { ...(tournament.pendingHolds || {}) };
    const expiredUids = Object.keys(pendingHolds).filter((uid) => pendingHolds[uid].expiresAt < now);
    if (expiredUids.length === 0) continue;

    for (const uid of expiredUids) delete pendingHolds[uid];
    await tournamentDoc.ref.update({ pendingHolds });
  }
});

// Reparte a los inscritos confirmados en grupos todos-contra-todos lo mas parejos
// posible, y crea de antemano los partidos de cada grupo (cada par de jugadores del
// grupo juega una vez). Se puede llamar en cualquier momento despues de la fecha
// limite de inscripcion -- no hace falta esperar a un job automatico.
export const generateTournamentGroups = onCall<{ tournamentId: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');
  await requireCoach(uid);

  const { tournamentId } = request.data;
  if (!tournamentId) throw new HttpsError('invalid-argument', 'Falta el id del torneo.');

  const tournamentRef = db.collection('tournaments').doc(tournamentId);
  const tournamentSnap = await tournamentRef.get();
  if (!tournamentSnap.exists) throw new HttpsError('not-found', 'Torneo no encontrado.');
  const tournament = tournamentSnap.data() as any;

  if (tournament.status !== 'open') {
    throw new HttpsError('failed-precondition', 'Los grupos de este torneo ya fueron generados.');
  }
  const participantIds: string[] = tournament.participantIds || [];
  if (participantIds.length < 2) {
    throw new HttpsError('failed-precondition', 'Necesitas al menos 2 inscritos confirmados para generar grupos.');
  }

  const groupSize: number = tournament.groupSize || 4;
  const shuffled = [...participantIds].sort(() => Math.random() - 0.5);
  const groupCount = Math.max(1, Math.round(shuffled.length / groupSize));
  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  shuffled.forEach((playerId, i) => groups[i % groupCount].push(playerId));

  const batch = db.batch();
  groups.forEach((playerIds, index) => {
    const groupRef = tournamentRef.collection('groups').doc();
    batch.set(groupRef, {
      name: `Grupo ${String.fromCharCode(65 + index)}`,
      playerIds,
      standings: {},
    });

    for (let i = 0; i < playerIds.length; i++) {
      for (let j = i + 1; j < playerIds.length; j++) {
        const matchRef = tournamentRef.collection('matches').doc();
        batch.set(matchRef, {
          groupId: groupRef.id,
          playerAId: playerIds[i],
          playerBId: playerIds[j],
          status: 'pending',
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    }
  });

  batch.update(tournamentRef, { status: 'groups_generated' });
  await batch.commit();

  return { ok: true, groupCount };
});

// Recalcula la tabla de posiciones de un grupo a partir de sus partidos ya jugados.
// Orden: mas partidos ganados primero, y a igualdad de ganados, mejor diferencia de sets.
async function recalculateStandings(tournamentRef: FirebaseFirestore.DocumentReference, groupId: string) {
  const groupRef = tournamentRef.collection('groups').doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) return;
  const group = groupSnap.data() as any;

  const standings: Record<string, { played: number; won: number; lost: number; setsWon: number; setsLost: number; points: number }> = {};
  for (const playerId of group.playerIds || []) {
    standings[playerId] = { played: 0, won: 0, lost: 0, setsWon: 0, setsLost: 0, points: 0 };
  }

  const matchesSnap = await tournamentRef.collection('matches').where('groupId', '==', groupId).get();
  for (const matchDoc of matchesSnap.docs) {
    const match = matchDoc.data() as any;
    if (match.status !== 'completed') continue;

    const a = standings[match.playerAId];
    const b = standings[match.playerBId];
    if (!a || !b) continue;

    a.played += 1;
    b.played += 1;
    a.setsWon += match.scoreA;
    a.setsLost += match.scoreB;
    b.setsWon += match.scoreB;
    b.setsLost += match.scoreA;

    if (match.winnerId === match.playerAId) {
      a.won += 1;
      a.points += 1;
      b.lost += 1;
    } else {
      b.won += 1;
      b.points += 1;
      a.lost += 1;
    }
  }

  await groupRef.update({ standings });
}

// Carga el resultado de un partido (cantidad de sets ganados por cada lado) y
// recalcula la tabla de ese grupo. Se puede volver a cargar para corregir un error.
export const recordMatchResult = onCall<{
  tournamentId: string;
  matchId: string;
  scoreA: number;
  scoreB: number;
}>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');
  await requireCoach(uid);

  const { tournamentId, matchId, scoreA, scoreB } = request.data;
  if (!tournamentId || !matchId) throw new HttpsError('invalid-argument', 'Faltan datos del partido.');
  if (scoreA === scoreB) throw new HttpsError('invalid-argument', 'Un partido no puede terminar empatado.');

  const tournamentRef = db.collection('tournaments').doc(tournamentId);
  const matchRef = tournamentRef.collection('matches').doc(matchId);
  const matchSnap = await matchRef.get();
  if (!matchSnap.exists) throw new HttpsError('not-found', 'Partido no encontrado.');
  const match = matchSnap.data() as any;

  const winnerId = scoreA > scoreB ? match.playerAId : match.playerBId;
  await matchRef.update({
    status: 'completed',
    scoreA,
    scoreB,
    winnerId,
    playedAt: FieldValue.serverTimestamp(),
  });

  await recalculateStandings(tournamentRef, match.groupId);

  return { ok: true };
});
