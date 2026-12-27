import { Platform } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/firebase/config';
import { PaymentPurpose, PaymentPreferenceResponse, SubscriptionPlan } from '@/types';

// --- Reservas de clases ---
export const bookClass = httpsCallable<
  { slotId: string },
  { bookingId: string | null; waitlisted: boolean }
>(functions, 'bookClass');

export const moveBooking = httpsCallable<
  { bookingId: string; newSlotId: string },
  { ok: true }
>(functions, 'moveBooking');

export const cancelBooking = httpsCallable<{ bookingId: string }, { ok: true }>(
  functions,
  'cancelBooking'
);

// --- Grupos de entrenamiento ---
export const joinTrainingGroup = httpsCallable<
  { groupId: string },
  { ok: true; waitlisted: boolean }
>(functions, 'joinTrainingGroup');

export const leaveTrainingGroup = httpsCallable<{ groupId: string }, { ok: true }>(
  functions,
  'leaveTrainingGroup'
);

// --- Suscripciones ---
export const cancelSubscription = httpsCallable<Record<string, never>, { ok: true }>(
  functions,
  'cancelSubscription'
);

// Si el cambio de plan no requiere pago (tipicamente al bajar de plan), se aplica solo
// y devuelve applied: true. Si hay que cobrar la diferencia prorrateada, devuelve
// applied: false y amountDue > 0 -- ahi hay que llamar a createPaymentPreference con
// purpose: 'subscriptionChange'.
export const changeSubscriptionPlan = httpsCallable<
  { newPlan: SubscriptionPlan },
  { amountDue: number; applied: boolean }
>(functions, 'changeSubscriptionPlan');

// --- Pagos via Mercado Pago (Checkout Pro) ---
// Entrada unica para cobrar cualquier proposito de la app (clase, grupo, suscripcion,
// cambio de plan, paquete de clases o torneo). purposeId es el id de la reserva, del
// grupo, del plan, del paquete o del torneo, segun corresponda -- el monto siempre lo
// calcula el servidor, nunca se envia desde la app.
const _createPaymentPreference = httpsCallable<
  { purpose: PaymentPurpose; purposeId: string; platform: 'native' | 'web' },
  PaymentPreferenceResponse
>(functions, 'createPaymentPreference');

// El backend necesita saber si redirigir de vuelta al esquema propio de la app nativa o
// a la web app cuando Mercado Pago confirma el pago (ver paymentReturn en
// functions/src/payments.ts) -- se lo agregamos aca para no tener que pasarlo desde cada
// pantalla que inicia un pago.
export const createPaymentPreference = (data: { purpose: PaymentPurpose; purposeId: string }) =>
  _createPaymentPreference({ ...data, platform: Platform.OS === 'web' ? 'web' : 'native' });

// --- Tienda / Mercado Libre ---
export const refreshStoreProducts = httpsCallable<{ query: string }, { added: number }>(
  functions,
  'refreshStoreProducts'
);

// --- Paquetes de clases ---
export const scheduleClassFromPackage = httpsCallable<
  { userPackageId: string; slotId: string },
  { bookingId: string }
>(functions, 'scheduleClassFromPackage');

// --- Torneos ---
export const registerForTournament = httpsCallable<{ tournamentId: string }, { ok: true }>(
  functions,
  'registerForTournament'
);
