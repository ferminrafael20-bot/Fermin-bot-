import { useEffect, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { PaymentStatus } from '@/types';

const CONFIRMATION_TIMEOUT_MS = 20000;

// Escucha payments/{paymentId} hasta que el webhook de Mercado Pago (mercadoPagoWebhook
// en functions/src/payments.ts) confirme o rechace el pago, o hasta que pase el tiempo
// limite sin noticias. Pasar null en vez de un paymentId desactiva la escucha.
export function usePaymentConfirmation(
  paymentId: string | null,
  onResolved: (status: 'authorized' | 'failed' | 'timeout') => void
) {
  const resolvedRef = useRef(false);

  useEffect(() => {
    if (!paymentId) return;
    resolvedRef.current = false;

    const unsubscribe = onSnapshot(
      doc(db, 'payments', paymentId),
      (snap) => {
        const status = snap.data()?.status as PaymentStatus | undefined;
        if (resolvedRef.current || (status !== 'authorized' && status !== 'failed')) return;
        resolvedRef.current = true;
        onResolved(status);
      },
      () => {
        // Error de permisos o de red leyendo el pago -- no hay nada mas que escuchar,
        // asi que tratamos esto igual que si se hubiera agotado el tiempo de espera.
        if (resolvedRef.current) return;
        resolvedRef.current = true;
        onResolved('timeout');
      }
    );

    const timeout = setTimeout(() => {
      if (resolvedRef.current) return;
      resolvedRef.current = true;
      onResolved('timeout');
    }, CONFIRMATION_TIMEOUT_MS);

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentId]);
}
