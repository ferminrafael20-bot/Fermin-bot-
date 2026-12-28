import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ProfileScreen from '@/screens/profile/ProfileScreen';
import PaymentHistoryScreen from '@/screens/profile/PaymentHistoryScreen';
import { stackScreenOptions } from './screenOptions';

export type ProfileStackParamList = {
  Profile: undefined;
  PaymentHistory: undefined;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export default function ProfileNavigator() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Perfil' }} />
      <Stack.Screen
        name="PaymentHistory"
        component={PaymentHistoryScreen}
        options={{ title: 'Historial de pagos' }}
      />
    </Stack.Navigator>
  );
}
