import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from './firebaseAdmin';

export type Plan = 'basic' | 'plus' | 'pro';

const DAY_MS = 24 * 60 * 60 * 1000;

const PLAN_PRICES: Record<Plan, { price: number; discountPercent: number }> = {
  basic: { price: 9990, discountPercent: 5 },
  plus: { price: 19990, discountPercent: 12 },
  pro: { price: 29990, discountPercent: 20 },
};

// Usado por createPaymentPreference (payments.ts) para cobrar una suscripcion via
// el flujo generico de pagos (purpose: 'subscription', purposeId: plan).
export function getSubscriptionPrice(plan: Plan): number | undefined {
  return PLAN_PRICES[plan]?.price;
}

// Calcula cuanto hay que cobrar (o acreditar) para cambiar de plan a mitad de ciclo:
// se cobra el nuevo plan y se acredita el plan viejo, ambos solo por los dias que
// quedan hasta la renovacion -- nunca se cobra ni se acredita de mas por dias ya
// usados. Si el resultado es 0 o negativo (tipicamente al bajar de plan), el cambio
// es gratis e inmediato.
export async function calculateProrationAmount(
  uid: string,
  newPlan: Plan
): Promise<{ amountDue: number; currentPlan: Plan }> {
  const newPrice = PLAN_PRICES[newPlan]?.price;
  if (newPrice === undefined) throw new HttpsError('invalid-argument', 'Plan invalido.');

  const subsSnap = await db
    .collection('subscriptions')
    .where('userId', '==', uid)
    .where('status', '==', 'active')
    .limit(1)
    .get();
  if (subsSnap.empty) throw new HttpsError('failed-precondition', 'No tienes una suscripcion activa.');

  const sub = subsSnap.docs[0].data() as any;
  const currentPlan = sub.plan as Plan;
  if (currentPlan === newPlan) throw new HttpsError('failed-precondition', 'Ya tienes este plan.');

  const oldPrice = PLAN_PRICES[currentPlan].price;
  const daysRemaining = Math.max(0, Math.min(30, Math.ceil((sub.renewalDate - Date.now()) / DAY_MS)));
  const credit = (oldPrice * daysRemaining) / 30;
  const cost = (newPrice * daysRemaining) / 30;
  const amountDue = Math.max(0, Math.round(cost - credit));

  return { amountDue, currentPlan };
}

// Aplica el cambio de plan sobre la suscripcion activa del usuario, manteniendo su
// fecha de renovacion -- se usa tanto cuando el cambio es gratis (changeSubscriptionPlan)
// como cuando ya se cobro la diferencia (applyPaymentOutcome, purpose: 'subscriptionChange').
export async function changeActiveSubscriptionPlan(uid: string, newPlan: Plan) {
  const subsSnap = await db
    .collection('subscriptions')
    .where('userId', '==', uid)
    .where('status', '==', 'active')
    .limit(1)
    .get();
  if (subsSnap.empty) return;

  const planInfo = PLAN_PRICES[newPlan];
  await subsSnap.docs[0].ref.update({ plan: newPlan, discountPercent: planInfo.discountPercent });
  await db.collection('users').doc(uid).update({ subscriptionPlan: newPlan });
}

// Llamado por la app cuando el alumno quiere cambiar de plan. Si el cambio no requiere
// pago (amountDue === 0, tipicamente al bajar de plan) se aplica de inmediato; si hay
// que cobrar una diferencia, la app debe llamar a createPaymentPreference con
// purpose: 'subscriptionChange' y recien ahi se aplica (ver payments.ts).
export const changeSubscriptionPlan = onCall<{ newPlan: Plan }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  const { newPlan } = request.data;
  const { amountDue } = await calculateProrationAmount(uid, newPlan);

  if (amountDue === 0) {
    await changeActiveSubscriptionPlan(uid, newPlan);
    return { amountDue: 0, applied: true };
  }

  return { amountDue, applied: false };
});

export const cancelSubscription = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  await db.collection('users').doc(uid).update({
    subscriptionActive: false,
  });

  const subsSnap = await db
    .collection('subscriptions')
    .where('userId', '==', uid)
    .where('status', '==', 'active')
    .get();
  await Promise.all(subsSnap.docs.map((d) => d.ref.update({ status: 'cancelled' })));

  return { ok: true };
});

// Usado por applyPaymentOutcome (payments.ts) cuando payment.purpose === 'subscription'.
export async function activateSubscription(uid: string, plan: Plan) {
  const planInfo = PLAN_PRICES[plan];
  const now = Date.now();
  const renewalDate = now + 30 * 24 * 60 * 60 * 1000;

  await db.collection('users').doc(uid).update({
    subscriptionActive: true,
    subscriptionPlan: plan,
  });

  await db.collection('subscriptions').add({
    userId: uid,
    plan,
    status: 'active',
    discountPercent: planInfo.discountPercent,
    startDate: now,
    renewalDate,
  });
}
