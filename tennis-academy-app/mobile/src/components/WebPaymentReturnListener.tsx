import React, { useEffect, useState } from 'react';
import { Platform, View, ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { usePaymentConfirmation } from '@/hooks/usePaymentConfirmation';
import { COLORS, FONTS, RADIUS } from '@/theme';

const STATUS_MESSAGE: Record<'authorized' | 'failed' | 'timeout', string> = {
  authorized: 'Pago exitoso. Tu pago fue confirmado correctamente.',
  failed: 'Mercado Pago rechazo el pago. Intenta nuevamente desde la app.',
  timeout: 'Seguimos confirmando tu pago. Revisa el historial de pagos mas tarde.',
};

// Solo tiene efecto en web. Cuando Mercado Pago redirige de vuelta a la web app
// (paymentReturn en functions/src/payments.ts, con platform=web), cae en la URL de la
// web app con ?paymentId=... -- este componente, montado una vez en App.tsx, retoma la
// confirmacion desde ahi, ya que la pantalla que inicio el pago (PaymentCheckoutScreen)
// dejo de existir en cuanto el navegador se fue a Mercado Pago.
export default function WebPaymentReturnListener() {
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('paymentId');
    if (id) setPaymentId(id);
  }, []);

  usePaymentConfirmation(paymentId, (status) => {
    setMessage(STATUS_MESSAGE[status]);
    window.history.replaceState(null, '', window.location.pathname);
  });

  if (Platform.OS !== 'web' || !paymentId) return null;

  return (
    <View style={styles.overlay}>
      {message ? (
        <View style={styles.card}>
          <Text style={styles.text}>{message}</Text>
          <TouchableOpacity style={styles.button} onPress={() => setPaymentId(null)}>
            <Text style={styles.buttonText}>Listo</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Confirmando pago...</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  loadingText: { color: '#fff', marginTop: 12, fontFamily: FONTS.displaySemiBold },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 24, maxWidth: 320 },
  text: { fontSize: 15, color: COLORS.text, marginBottom: 16, textAlign: 'center' },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 12 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold },
});
