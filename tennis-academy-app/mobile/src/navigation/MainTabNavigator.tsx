import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '@/screens/HomeScreen';
import ClassesNavigator from './ClassesNavigator';
import GroupsNavigator from './GroupsNavigator';
import SubscriptionNavigator from './SubscriptionNavigator';
import StoreNavigator from './StoreNavigator';
import ProfileNavigator from './ProfileNavigator';
import TournamentsNavigator from './TournamentsNavigator';
import { COLORS, FONTS } from '@/theme';

export type MainTabParamList = {
  Home: undefined;
  Classes: undefined;
  Groups: undefined;
  Subscription: undefined;
  Store: undefined;
  Tournaments: undefined;
  Profile: undefined;
};

const ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Classes: 'tennisball',
  Groups: 'people',
  Subscription: 'star',
  Store: 'bag',
  Tournaments: 'trophy',
  Profile: 'person-circle',
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#9a9a9a',
        tabBarLabelStyle: { fontFamily: FONTS.displaySemiBold, fontSize: 10 },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={ICONS[route.name as keyof MainTabParamList]} color={color} size={size} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Inicio' }} />
      <Tab.Screen name="Classes" component={ClassesNavigator} options={{ title: 'Clases' }} />
      <Tab.Screen name="Groups" component={GroupsNavigator} options={{ title: 'Grupos' }} />
      <Tab.Screen name="Subscription" component={SubscriptionNavigator} options={{ title: 'Suscripcion' }} />
      <Tab.Screen name="Store" component={StoreNavigator} options={{ title: 'Tienda' }} />
      <Tab.Screen name="Tournaments" component={TournamentsNavigator} options={{ title: 'Torneos' }} />
      <Tab.Screen name="Profile" component={ProfileNavigator} options={{ title: 'Perfil' }} />
    </Tab.Navigator>
  );
}
