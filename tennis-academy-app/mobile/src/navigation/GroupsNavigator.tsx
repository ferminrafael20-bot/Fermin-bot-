import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import GroupsListScreen from '@/screens/groups/GroupsListScreen';
import PaymentCheckoutScreen from '@/screens/payment/PaymentCheckoutScreen';

export type GroupsStackParamList = {
  GroupsList: undefined;
  PaymentCheckout: { url: string; paymentId: string };
};

const Stack = createNativeStackNavigator<GroupsStackParamList>();

export default function GroupsNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="GroupsList" component={GroupsListScreen} options={{ title: 'Grupos de entrenamiento' }} />
      <Stack.Screen name="PaymentCheckout" component={PaymentCheckoutScreen} options={{ title: 'Pago' }} />
    </Stack.Navigator>
  );
}
