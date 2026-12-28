import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { COLORS } from '@/theme';

type Params = { url: string; paymentId: string };
type Props = NativeStackScreenProps<{ PaymentCheckout: Params }, 'PaymentCheckout'>;

// En web no hay WebView ni esquema propio para interceptar: se redirige la pestana
// entera a Mercado Pago (igual que cualquier checkout de una pagina web comun). Cuando
// Mercado Pago redirige de vuelta, cae en paymentReturn (functions/src/payments.ts),
// que para platform=web manda de vuelta a esta misma web app -- WebPaymentReturnListener
// (montado en App.tsx) es quien retoma la confirmacion del pago desde ahi, porque esta
// pantalla ya dejo de existir en cuanto el navegador se fue a Mercado Pago.
export default function PaymentCheckoutScreen({ route }: Props) {
  const { url } = route.params;

  useEffect(() => {
    window.location.href = url;
  }, [url]);

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={styles.text}>Redirigiendo a Mercado Pago...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: { marginTop: 12, color: '#555' },
});
