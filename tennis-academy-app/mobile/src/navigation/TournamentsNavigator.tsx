import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TournamentsListScreen from '@/screens/tournaments/TournamentsListScreen';
import TournamentDetailScreen from '@/screens/tournaments/TournamentDetailScreen';
import PaymentCheckoutScreen from '@/screens/payment/PaymentCheckoutScreen';
import { stackScreenOptions } from './screenOptions';

export type TournamentsStackParamList = {
  TournamentsList: undefined;
  TournamentDetail: { tournamentId: string };
  PaymentCheckout: { url: string; paymentId: string };
};

const Stack = createNativeStackNavigator<TournamentsStackParamList>();

export default function TournamentsNavigator() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="TournamentsList" component={TournamentsListScreen} options={{ title: 'Torneos' }} />
      <Stack.Screen name="TournamentDetail" component={TournamentDetailScreen} options={{ title: 'Torneo' }} />
      <Stack.Screen name="PaymentCheckout" component={PaymentCheckoutScreen} options={{ title: 'Pago' }} />
    </Stack.Navigator>
  );
}
