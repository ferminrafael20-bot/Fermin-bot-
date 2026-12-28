import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SubscriptionScreen from '@/screens/subscription/SubscriptionScreen';
import PaymentCheckoutScreen from '@/screens/payment/PaymentCheckoutScreen';
import { stackScreenOptions } from './screenOptions';

export type SubscriptionStackParamList = {
  Subscription: undefined;
  PaymentCheckout: { url: string; paymentId: string };
};

const Stack = createNativeStackNavigator<SubscriptionStackParamList>();

export default function SubscriptionNavigator() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Subscription" component={SubscriptionScreen} options={{ title: 'Suscripcion y descuentos' }} />
      <Stack.Screen name="PaymentCheckout" component={PaymentCheckoutScreen} options={{ title: 'Pago' }} />
    </Stack.Navigator>
  );
}
