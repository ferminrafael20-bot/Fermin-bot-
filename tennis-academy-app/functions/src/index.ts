import { setGlobalOptions } from 'firebase-functions/v2';

// Mismo continente que la base de datos Firestore (southamerica-east1, Sao Paulo) para
// no agregar latencia extra entre las Functions y Firestore/Mercado Pago/los usuarios en Chile.
setGlobalOptions({ region: 'southamerica-east1' });

export { bookClass, moveBooking, cancelBooking, adminCancelBooking, releaseExpiredHolds } from './bookings';
export { joinTrainingGroup, leaveTrainingGroup } from './groups';
export { cancelSubscription, changeSubscriptionPlan } from './subscriptions';
export { scheduleClassFromPackage } from './classPackages';
export { createPaymentPreference, mercadoPagoWebhook, paymentReturn, refundPayment } from './payments';
export { refreshStoreProducts, refreshStoreProductsScheduled } from './scraper';
export {
  registerForTournament,
  releaseExpiredTournamentHolds,
  generateTournamentGroups,
  recordMatchResult,
} from './tournaments';
