import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, Alert, Text } from 'react-native';
import { WebView, WebViewNavigation } from 'react-native-webview';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { PaymentStatus } from '@/types';

type Params = { url: string; paymentId: string };
type Props = NativeStackScreenProps<{ PaymentCheckout: Params }, 'PaymentCheckout'>;

// La Cloud Function paymentReturn (functions/src/payments.ts) recibe la redireccion del
// navegador de Mercado Pago y redirige a este esquema propio de la app. Un esquema
// custom no es una URL "navegable" real, asi que hay que interceptarlo con
// onShouldStartLoadWithRequest. La confirmacion real del pago no depende de esta
// redireccion sino del webhook mercadoPagoWebhook, que escribe el resultado en
// payments/{paymentId} de forma asincrona -- por eso esta pantalla escucha ese
// documento en vez de llamar a una funcion de "confirmar".
const RETURN_URL_MARKER = 'academiatenis://payment-return';
const CONFIRMATION_TIMEOUT_MS = 20000;

export default function PaymentCheckoutScreen({ route, navigation }: Props) {
  const { url, paymentId } = route.params;
  const [waitingForWebhook, setWaitingForWebhook] = useState(false);
  const handledRef = useRef(false);
  const resolvedRef = useRef(false);

  useEffect(() => {
    if (!waitingForWebhook) return;

    const unsubscribe = onSnapshot(doc(db, 'payments', paymentId), (snap) => {
      const status = snap.data()?.status as PaymentStatus | undefined;
      if (resolvedRef.current || (status !== 'authorized' && status !== 'failed')) return;
      resolvedRef.current = true;

      if (status === 'authorized') {
        Alert.alert('Pago exitoso', 'Tu pago fue confirmado correctamente.', [
          { text: 'Listo', onPress: () => navigation.popToTop() },
        ]);
      } else {
        Alert.alert('Pago rechazado', 'Mercado Pago rechazo el pago. Intenta nuevamente.', [
          { text: 'Ok', onPress: () => navigation.goBack() },
        ]);
      }
    });

    const timeout = setTimeout(() => {
      if (resolvedRef.current) return;
      resolvedRef.current = true;
      Alert.alert(
        'Seguimos confirmando tu pago',
        'Esto puede tardar unos minutos. Revisa el historial de pagos mas tarde.',
        [{ text: 'Ok', onPress: () => navigation.popToTop() }]
      );
    }, CONFIRMATION_TIMEOUT_MS);

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, [waitingForWebhook, paymentId, navigation]);

  const handleShouldStartLoad = (navState: WebViewNavigation) => {
    if (navState.url.startsWith(RETURN_URL_MARKER)) {
      if (!handledRef.current) {
        handledRef.current = true;
        setWaitingForWebhook(true);
      }
      return false;
    }
    return true;
  };

  return (
    <View style={styles.container}>
      <WebView
        source={{ uri: url }}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#9e65d6" />
          </View>
        )}
      />
      {waitingForWebhook && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.overlayText}>Confirmando pago...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayText: { color: '#fff', marginTop: 12, fontWeight: '600' },
});
