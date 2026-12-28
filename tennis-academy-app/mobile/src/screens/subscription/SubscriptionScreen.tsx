import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Linking } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { useAuth } from '@/context/AuthContext';
import { AffiliatedBrand, SubscriptionPlan } from '@/types';
import { createPaymentPreference, cancelSubscription, changeSubscriptionPlan } from '@/services/api';
import { SubscriptionStackParamList } from '@/navigation/SubscriptionNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<SubscriptionStackParamList, 'Subscription'>;

const PLANS: { id: SubscriptionPlan; name: string; price: number; discount: number }[] = [
  { id: 'basic', name: 'Basico', price: 9990, discount: 5 },
  { id: 'plus', name: 'Plus', price: 19990, discount: 12 },
  { id: 'pro', name: 'Pro', price: 29990, discount: 20 },
];

export default function SubscriptionScreen({ navigation }: Props) {
  const { profile } = useAuth();
  const [brands, setBrands] = useState<AffiliatedBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState<SubscriptionPlan | null>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'affiliatedBrands'), (snap) => {
      setBrands(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AffiliatedBrand)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    setBusyPlan(plan);
    try {
      if (profile?.subscriptionActive && profile.subscriptionPlan && profile.subscriptionPlan !== plan) {
        const { data } = await changeSubscriptionPlan({ newPlan: plan });
        if (data.applied) {
          Alert.alert('Plan actualizado', 'Tu plan se cambio sin costo adicional.');
          return;
        }
        const payment = await createPaymentPreference({ purpose: 'subscriptionChange', purposeId: plan });
        navigation.navigate('PaymentCheckout', { url: payment.data.url, paymentId: payment.data.paymentId });
        return;
      }

      const { data } = await createPaymentPreference({ purpose: 'subscription', purposeId: plan });
      navigation.navigate('PaymentCheckout', {
        url: data.url,
        paymentId: data.paymentId,
      });
    } catch (err: any) {
      Alert.alert('No se pudo procesar el cambio', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleVisitWebsite = (url: string) => {
    Linking.openURL(url).catch(() =>
      Alert.alert('No se pudo abrir el enlace', 'Intenta nuevamente.')
    );
  };

  const handleCancel = () => {
    Alert.alert('Cancelar suscripcion', 'Perderas tus descuentos activos. Continuar?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Si, cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelSubscription({});
          } catch (err: any) {
            Alert.alert('No se pudo cancelar', err?.message ?? 'Intenta nuevamente.');
          }
        },
      },
    ]);
  };

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={{ padding: 16 }}
      data={brands}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View>
          <Text style={styles.sectionTitle}>Planes de suscripcion</Text>
          {PLANS.map((plan) => (
            <View key={plan.id} style={styles.card}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>{plan.name}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{plan.discount}% OFF</Text>
                </View>
              </View>
              <Text style={styles.detail}>Descuento en clases y marcas afiliadas</Text>
              <Text style={styles.price}>${plan.price.toLocaleString('es-CL')}<Text style={styles.priceUnit}> /mes</Text></Text>
              {profile?.subscriptionActive && profile.subscriptionPlan === plan.id ? (
                <TouchableOpacity style={styles.dangerButton} onPress={handleCancel}>
                  <Text style={styles.buttonText}>Cancelar mi plan</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.button}
                  disabled={busyPlan === plan.id}
                  onPress={() => handleSubscribe(plan.id)}
                >
                  <Text style={styles.buttonText}>
                    {busyPlan === plan.id
                      ? 'Procesando...'
                      : profile?.subscriptionActive
                      ? 'Cambiar a este plan'
                      : 'Suscribirme'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
          <Text style={styles.sectionTitle}>Marcas afiliadas</Text>
          {loading && <ActivityIndicator color={COLORS.primary} />}
        </View>
      }
      ListEmptyComponent={
        !loading ? <Text style={styles.empty}>Aun no hay marcas afiliadas cargadas.</Text> : null
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.title}>{item.name}</Text>
          {item.description ? <Text style={styles.detail}>{item.description}</Text> : null}
          <Text style={styles.detail}>Codigo de descuento: {item.code}</Text>
          <Text style={styles.price}>{item.discountPercent}% de descuento</Text>
          {item.websiteUrl ? (
            <TouchableOpacity style={styles.button} onPress={() => handleVisitWebsite(item.websiteUrl!)}>
              <Text style={styles.buttonText}>Visitar tienda</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  sectionTitle: { fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text, marginTop: 8, marginBottom: 12 },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 20 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, marginBottom: 14, ...SHADOW.card },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text, marginBottom: 4 },
  badge: { backgroundColor: COLORS.accent, borderRadius: RADIUS.pill, paddingVertical: 3, paddingHorizontal: 10 },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#141400' },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 2 },
  price: { fontFamily: FONTS.display, fontSize: 19, color: COLORS.primaryDark, marginTop: 8, marginBottom: 10 },
  priceUnit: { fontFamily: FONTS.displaySemiBold, fontSize: 12, color: COLORS.textMuted },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 12 },
  dangerButton: { backgroundColor: COLORS.danger, borderRadius: RADIUS.md, padding: 12 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 13 },
});
