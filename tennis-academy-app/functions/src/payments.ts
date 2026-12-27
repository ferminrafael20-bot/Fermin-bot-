import { onCall, HttpsError, onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { db } from './firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';
import { Preference, Payment, PaymentRefund } from 'mercadopago';
import { activateSubscription, getSubscriptionPrice, calculateProrationAmount, changeActiveSubscriptionPlan } from './subscriptions';
import { activateClassPackage } from './classPackages';
import { getMercadoPagoClient, getNotificationUrl, getReturnUrl, getWebAppUrl } from './mercadopago';

type Purpose = 'class' | 'group' | 'subscription' | 'subscriptionChange' | 'classPackage' | 'tournament';

const PURPOSE_TITLES: Record<Purpose, string> = {
  class: 'Clase individual',
  group: 'Grupo de entrenamiento',
  subscription: 'Suscripcion',
  subscriptionChange: 'Cambio de plan',
  classPackage: 'Paquete de clases',
  tournament: 'Inscripcion a torneo',
};

// Calcula el monto real a cobrar en el servidor -- nunca se confia en un monto
// enviado por el cliente, para evitar que alguien pague menos de lo debido.
async function resolveAmount(
  purpose: Purpose,
  purposeId: string,
  uid: string
): Promise<number> {
  if (purpose === 'class') {
    const bookingSnap = await db.collection('bookings').doc(purposeId).get();
    if (!bookingSnap.exists) throw new HttpsError('not-found', 'Reserva no encontrada.');
    const booking = bookingSnap.data() as any;
    if (booking.userId !== uid) throw new HttpsError('permission-denied', 'Esta reserva no es tuya.');
    const slotSnap = await db.collection('classSlots').doc(booking.slotId).get();
    if (!slotSnap.exists) throw new HttpsError('not-found', 'Clase no encontrada.');
    return (slotSnap.data() as any).price;
  }
  if (purpose === 'group') {
    const groupSnap = await db.collection('trainingGroups').doc(purposeId).get();
    if (!groupSnap.exists) throw new HttpsError('not-found', 'Grupo no encontrado.');
    return (groupSnap.data() as any).monthlyPrice;
  }
  if (purpose === 'classPackage') {
    const packageSnap = await db.collection('classPackages').doc(purposeId).get();
    if (!packageSnap.exists) throw new HttpsError('not-found', 'Paquete no encontrado.');
    return (packageSnap.data() as any).price;
  }
  if (purpose === 'subscription') {
    const price = getSubscriptionPrice(purposeId as 'basic' | 'plus' | 'pro');
    if (!price) throw new HttpsError('invalid-argument', 'Plan invalido.');
    return price;
  }
  if (purpose === 'subscriptionChange') {
    const { amountDue } = await calculateProrationAmount(uid, purposeId as 'basic' | 'plus' | 'pro');
    if (amountDue <= 0) throw new HttpsError('failed-precondition', 'Este cambio de plan no requiere pago.');
    return amountDue;
  }
  if (purpose === 'tournament') {
    const tournamentSnap = await db.collection('tournaments').doc(purposeId).get();
    if (!tournamentSnap.exists) throw new HttpsError('not-found', 'Torneo no encontrado.');
    return (tournamentSnap.data() as any).registrationFee;
  }
  throw new HttpsError('invalid-argument', 'Proposito de pago invalido.');
}

// Reemplaza createWebpayTransaction: crea una preferencia de pago de Mercado Pago
// (Checkout Pro) para cualquier proposito de cobro de la app. El monto siempre se
// recalcula en el servidor via resolveAmount.
export const createPaymentPreference = onCall<{
  purpose: Purpose;
  purposeId: string;
  platform?: 'native' | 'web';
}>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  const { purpose, purposeId, platform } = request.data;
  if (!purpose || !purposeId) throw new HttpsError('invalid-argument', 'Faltan datos del pago.');

  const amount = await resolveAmount(purpose, purposeId, uid);
  const paymentRef = db.collection('payments').doc();

  // paymentReturn (mas abajo) necesita saber si redirigir al esquema propio de la app
  // nativa o de vuelta a la web app -- se lo pasamos como query param, Mercado Pago lo
  // conserva y lo reenvia tal cual al redirigir.
  const returnUrl = `${getReturnUrl()}?platform=${platform === 'web' ? 'web' : 'native'}`;

  const client = getMercadoPagoClient();
  const preference = await new Preference(client).create({
    body: {
      items: [
        {
          id: purposeId,
          title: PURPOSE_TITLES[purpose],
          quantity: 1,
          unit_price: amount,
          currency_id: 'CLP',
        },
      ],
      external_reference: paymentRef.id,
      notification_url: getNotificationUrl(),
      back_urls: {
        success: returnUrl,
        pending: returnUrl,
        failure: returnUrl,
      },
      auto_return: 'approved',
    },
  });

  const checkoutUrl = preference.init_point || preference.sandbox_init_point;
  if (!checkoutUrl) throw new HttpsError('internal', 'Mercado Pago no devolvio una URL de pago.');

  await paymentRef.set({
    userId: uid,
    purpose,
    purposeId,
    amount,
    mpPreferenceId: preference.id,
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
  });

  return { paymentId: paymentRef.id, url: checkoutUrl };
});

async function applyPaymentOutcome(
  purpose: Purpose,
  purposeId: string,
  uid: string,
  authorized: boolean,
  paymentId: string
) {
  if (purpose === 'class') {
    const bookingRef = db.collection('bookings').doc(purposeId);
    await db.runTransaction(async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) return;
      const booking = bookingSnap.data() as any;
      const slotRef = db.collection('classSlots').doc(booking.slotId);
      const slotSnap = await tx.get(slotRef);
      if (!slotSnap.exists) return;
      const slot = slotSnap.data() as any;
      const pendingHolds = { ...(slot.pendingHolds || {}) };
      delete pendingHolds[uid];

      if (authorized) {
        const bookedBy = Array.from(new Set([...(slot.bookedBy || []), uid]));
        tx.update(slotRef, {
          pendingHolds,
          bookedBy,
          status: bookedBy.length >= slot.capacity ? 'full' : 'open',
        });
        tx.update(bookingRef, { status: 'confirmed', paymentId: purposeId });
      } else {
        tx.update(slotRef, { pendingHolds, status: 'open' });
        tx.update(bookingRef, { status: 'cancelled' });
      }
    });
  } else if (purpose === 'group') {
    const groupRef = db.collection('trainingGroups').doc(purposeId);
    await db.runTransaction(async (tx) => {
      const groupSnap = await tx.get(groupRef);
      if (!groupSnap.exists) return;
      const group = groupSnap.data() as any;
      const pendingMemberIds = (group.pendingMemberIds || []).filter((id: string) => id !== uid);
      if (authorized) {
        const memberIds = Array.from(new Set([...(group.memberIds || []), uid]));
        tx.update(groupRef, { memberIds, pendingMemberIds });
      } else {
        // El pago fallo, asi que el cupo que esa persona tenia retenido pasa a quien
        // este primero en la lista de espera.
        const waitlist: string[] = [...(group.waitlist || [])];
        if (waitlist.length > 0) {
          const nextUid = waitlist.shift()!;
          pendingMemberIds.push(nextUid);
        }
        tx.update(groupRef, { pendingMemberIds, waitlist });
      }
    });
  } else if (purpose === 'subscription' && authorized) {
    await activateSubscription(uid, purposeId as 'basic' | 'plus' | 'pro');
  } else if (purpose === 'subscriptionChange' && authorized) {
    await changeActiveSubscriptionPlan(uid, purposeId as 'basic' | 'plus' | 'pro');
  } else if (purpose === 'classPackage' && authorized) {
    await activateClassPackage(uid, purposeId, paymentId);
  } else if (purpose === 'tournament') {
    const tournamentRef = db.collection('tournaments').doc(purposeId);
    await db.runTransaction(async (tx) => {
      const tournamentSnap = await tx.get(tournamentRef);
      if (!tournamentSnap.exists) return;
      const tournament = tournamentSnap.data() as any;
      const pendingHolds = { ...(tournament.pendingHolds || {}) };
      delete pendingHolds[uid];
      if (authorized) {
        const participantIds = Array.from(new Set([...(tournament.participantIds || []), uid]));
        tx.update(tournamentRef, { pendingHolds, participantIds });
      } else {
        tx.update(tournamentRef, { pendingHolds });
      }
    });
  }
}

// Webhook real servidor-a-servidor: Mercado Pago llama esta URL de forma independiente
// del navegador del usuario apenas el estado de un pago cambia, asi que la confirmacion
// nunca depende de que el usuario vuelva a abrir la app (a diferencia del flujo anterior
// con Transbank). Mercado Pago puede reenviar la misma notificacion mas de una vez, por
// eso se verifica que el pago no este ya procesado antes de aplicar sus efectos.
export const mercadoPagoWebhook = onRequest(async (req, res) => {
  try {
    const type = (req.query.type || req.body?.type) as string | undefined;
    const dataId = (req.query['data.id'] || req.body?.data?.id) as string | undefined;

    if (type !== 'payment' || !dataId) {
      res.status(200).send('ignored');
      return;
    }

    const client = getMercadoPagoClient();
    const mpPayment = await new Payment(client).get({ id: dataId });
    const paymentId = mpPayment.external_reference;
    if (!paymentId) {
      res.status(200).send('no external_reference');
      return;
    }

    const paymentRef = db.collection('payments').doc(paymentId);
    const paymentSnap = await paymentRef.get();
    if (!paymentSnap.exists) {
      res.status(200).send('payment not found');
      return;
    }
    const payment = paymentSnap.data() as any;
    if (payment.status === 'authorized' || payment.status === 'failed') {
      res.status(200).send('already processed');
      return;
    }

    const authorized = mpPayment.status === 'approved';
    const isFinal = authorized || mpPayment.status === 'rejected' || mpPayment.status === 'cancelled';
    if (!isFinal) {
      res.status(200).send('pending');
      return;
    }

    await paymentRef.update({
      status: authorized ? 'authorized' : 'failed',
      mpPaymentId: dataId,
      confirmedAt: FieldValue.serverTimestamp(),
    });

    await applyPaymentOutcome(payment.purpose, payment.purposeId, payment.userId, authorized, paymentId);

    res.status(200).send('ok');
  } catch (err) {
    logger.error('Error procesando webhook de Mercado Pago', err);
    res.status(500).send('error');
  }
});

// Deshace los efectos de applyPaymentOutcome cuando un admin reembolsa un pago ya
// aprobado. No se puede deshacer todo perfectamente (p.ej. clases ya tomadas de un
// paquete), asi que esto libera lo que todavia es reversible y deja constancia del
// estado para que la academia resuelva manualmente los casos especiales.
async function reversePaymentOutcome(purpose: Purpose, purposeId: string, uid: string, paymentId: string) {
  if (purpose === 'class') {
    const bookingRef = db.collection('bookings').doc(purposeId);
    await db.runTransaction(async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) return;
      const booking = bookingSnap.data() as any;
      const slotRef = db.collection('classSlots').doc(booking.slotId);
      const slotSnap = await tx.get(slotRef);
      if (slotSnap.exists) {
        const slot = slotSnap.data() as any;
        const bookedBy = (slot.bookedBy || []).filter((id: string) => id !== uid);
        tx.update(slotRef, { bookedBy, status: slot.status === 'cancelled' ? 'cancelled' : 'open' });
      }
      tx.update(bookingRef, { status: 'cancelled' });
    });
  } else if (purpose === 'group') {
    const groupRef = db.collection('trainingGroups').doc(purposeId);
    await db.runTransaction(async (tx) => {
      const groupSnap = await tx.get(groupRef);
      if (!groupSnap.exists) return;
      const group = groupSnap.data() as any;
      const memberIds = (group.memberIds || []).filter((id: string) => id !== uid);
      const pendingMemberIds: string[] = [...(group.pendingMemberIds || [])];
      const waitlist: string[] = [...(group.waitlist || [])];
      if (waitlist.length > 0) {
        const nextUid = waitlist.shift()!;
        pendingMemberIds.push(nextUid);
      }
      tx.update(groupRef, { memberIds, pendingMemberIds, waitlist });
    });
  } else if (purpose === 'subscription') {
    const subsSnap = await db
      .collection('subscriptions')
      .where('userId', '==', uid)
      .where('plan', '==', purposeId)
      .where('status', '==', 'active')
      .get();
    await Promise.all(subsSnap.docs.map((d) => d.ref.update({ status: 'cancelled' })));
    await db.collection('users').doc(uid).update({ subscriptionActive: false });
  } else if (purpose === 'classPackage') {
    const packagesSnap = await db.collection('userPackages').where('paymentId', '==', paymentId).get();
    await Promise.all(
      packagesSnap.docs.map((d) => d.ref.update({ status: 'cancelled', remainingClasses: 0 }))
    );
  } else if (purpose === 'tournament') {
    // Si el torneo ya genero los grupos, sacar al jugador deja partidos jugados contra
    // alguien que ya no participa -- la academia tiene que resolver eso a mano (igual
    // que un paquete de clases con creditos ya usados).
    const tournamentRef = db.collection('tournaments').doc(purposeId);
    await tournamentRef.update({
      participantIds: FieldValue.arrayRemove(uid),
    });
  }
}

// Reembolso desde el panel de administracion: solo un admin puede reembolsar, y solo un
// pago que ya esta aprobado. El reembolso real lo hace Mercado Pago (reversa el cobro
// con el medio de pago original); aqui ademas se deshace lo que la app activo con ese
// pago (cupo de clase, membresia de grupo, suscripcion o paquete).
export const refundPayment = onCall<{ paymentId: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');

  const callerSnap = await db.collection('users').doc(uid).get();
  if (!callerSnap.exists || (callerSnap.data() as any).role !== 'admin') {
    throw new HttpsError('permission-denied', 'Solo un administrador puede reembolsar un pago.');
  }

  const { paymentId } = request.data;
  if (!paymentId) throw new HttpsError('invalid-argument', 'Falta el id del pago.');

  const paymentRef = db.collection('payments').doc(paymentId);
  const paymentSnap = await paymentRef.get();
  if (!paymentSnap.exists) throw new HttpsError('not-found', 'Pago no encontrado.');
  const payment = paymentSnap.data() as any;
  if (payment.status !== 'authorized') {
    throw new HttpsError('failed-precondition', 'Solo se puede reembolsar un pago aprobado.');
  }
  if (!payment.mpPaymentId) {
    throw new HttpsError('failed-precondition', 'Este pago no tiene un pago de Mercado Pago asociado.');
  }

  const client = getMercadoPagoClient();
  await new PaymentRefund(client).total({ payment_id: payment.mpPaymentId });

  await paymentRef.update({ status: 'refunded', refundedAt: FieldValue.serverTimestamp() });
  await reversePaymentOutcome(payment.purpose, payment.purposeId, payment.userId, paymentId);

  return { ok: true };
});

// Punto de retorno publico al que Mercado Pago redirige el navegador del usuario luego
// de pagar (back_urls). Si viene de la app nativa (platform=native, o ausente -- valor
// por defecto para no romper preferencias viejas), redirige al esquema propio de la app
// para que el WebView del checkout lo intercepte (ver
// mobile/src/screens/payment/PaymentCheckoutScreen.native.tsx). Si viene de la web
// (platform=web), redirige a la propia web app, que retoma la confirmacion desde ahi
// (ver mobile/src/components/WebPaymentReturnListener.tsx). La confirmacion real del
// pago nunca depende de esta pagina en ningun caso, sino del webhook de arriba.
export const paymentReturn = onRequest((req, res) => {
  const status = (req.query?.collection_status || req.query?.status || '') as string;
  const externalReference = (req.query?.external_reference || '') as string;
  const platform = (req.query?.platform || 'native') as string;

  if (platform === 'web') {
    const redirectUrl = `${getWebAppUrl()}/?status=${encodeURIComponent(status)}&paymentId=${encodeURIComponent(externalReference)}`;
    res.redirect(302, redirectUrl);
    return;
  }

  const redirectUrl = `academiatenis://payment-return?status=${encodeURIComponent(status)}&paymentId=${encodeURIComponent(externalReference)}`;
  res.set('Content-Type', 'text/html');
  res.send(`<!DOCTYPE html><html><body onload="location.href='${redirectUrl}'">
    Redirigiendo a la app... <a href="${redirectUrl}">Toca aqui si no vuelves automaticamente</a>
  </body></html>`);
});
