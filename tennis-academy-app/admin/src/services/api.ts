import { httpsCallable } from 'firebase/functions';
import { functions } from '@/firebase/config';

export const refreshStoreProducts = httpsCallable<{ query: string }, { added: number }>(
  functions,
  'refreshStoreProducts'
);

export const adminCancelBooking = httpsCallable<{ bookingId: string }, { ok: true }>(
  functions,
  'adminCancelBooking'
);

export const refundPayment = httpsCallable<{ paymentId: string }, { ok: true }>(
  functions,
  'refundPayment'
);

export const generateTournamentGroups = httpsCallable<
  { tournamentId: string },
  { ok: true; groupCount: number }
>(functions, 'generateTournamentGroups');

export const recordMatchResult = httpsCallable<
  { tournamentId: string; matchId: string; scoreA: number; scoreB: number },
  { ok: true }
>(functions, 'recordMatchResult');
