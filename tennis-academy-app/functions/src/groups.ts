import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from './firebaseAdmin';

export const joinTrainingGroup = onCall<{ groupId: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  const { groupId } = request.data;
  if (!groupId) throw new HttpsError('invalid-argument', 'Falta el id del grupo.');

  const groupRef = db.collection('trainingGroups').doc(groupId);
  let waitlisted = false;

  await db.runTransaction(async (tx) => {
    const groupSnap = await tx.get(groupRef);
    if (!groupSnap.exists) throw new HttpsError('not-found', 'Grupo no encontrado.');
    const group = groupSnap.data() as any;
    const memberIds: string[] = group.memberIds || [];
    const pendingMemberIds: string[] = group.pendingMemberIds || [];
    const waitlist: string[] = group.waitlist || [];

    if (memberIds.includes(uid)) throw new HttpsError('already-exists', 'Ya estas en este grupo.');
    if (pendingMemberIds.includes(uid) || waitlist.includes(uid)) {
      throw new HttpsError('already-exists', 'Ya tienes una solicitud pendiente para este grupo.');
    }

    if (memberIds.length + pendingMemberIds.length >= group.capacity) {
      tx.update(groupRef, { waitlist: [...waitlist, uid] });
      waitlisted = true;
      return;
    }

    tx.update(groupRef, { pendingMemberIds: [...pendingMemberIds, uid] });
  });

  return { ok: true, waitlisted };
});

export const leaveTrainingGroup = onCall<{ groupId: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  const { groupId } = request.data;
  if (!groupId) throw new HttpsError('invalid-argument', 'Falta el id del grupo.');

  const groupRef = db.collection('trainingGroups').doc(groupId);

  await db.runTransaction(async (tx) => {
    const groupSnap = await tx.get(groupRef);
    if (!groupSnap.exists) return;
    const group = groupSnap.data() as any;
    const wasMember = (group.memberIds || []).includes(uid);
    const memberIds = (group.memberIds || []).filter((id: string) => id !== uid);
    const pendingMemberIds: string[] = (group.pendingMemberIds || []).filter((id: string) => id !== uid);
    const waitlist: string[] = [...(group.waitlist || [])];

    // Si quien se va era un miembro confirmado (no alguien que solo estaba pagando),
    // el cupo que deja pasa a quien este primero en la lista de espera: queda como
    // "pendiente" igual que un alumno que recien se anoto, a la espera de que pague.
    if (wasMember && waitlist.length > 0) {
      const nextUid = waitlist.shift()!;
      pendingMemberIds.push(nextUid);
    }

    tx.update(groupRef, { memberIds, pendingMemberIds, waitlist });
  });

  return { ok: true };
});
