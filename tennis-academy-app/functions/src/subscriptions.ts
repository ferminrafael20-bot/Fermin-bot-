import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from './firebaseAdmin';

type Plan = 'basic' | 'plus' | 'pro';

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
