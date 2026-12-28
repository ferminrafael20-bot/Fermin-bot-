import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import StoreListScreen from '@/screens/store/StoreListScreen';
import ProductDetailScreen from '@/screens/store/ProductDetailScreen';
import { stackScreenOptions } from './screenOptions';

export type StoreStackParamList = {
  StoreList: undefined;
  ProductDetail: { productId: string };
};

const Stack = createNativeStackNavigator<StoreStackParamList>();

export default function StoreNavigator() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="StoreList" component={StoreListScreen} options={{ title: 'Tienda' }} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: 'Producto' }} />
    </Stack.Navigator>
  );
}
