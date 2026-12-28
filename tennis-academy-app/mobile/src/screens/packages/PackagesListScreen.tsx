import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { ClassPackage } from '@/types';
import { createPaymentPreference } from '@/services/api';
import { ClassesStackParamList } from '@/navigation/ClassesNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<ClassesStackParamList, 'Packages'>;

export default function PackagesListScreen({ navigation }: Props) {
  const [packages, setPackages] = useState<ClassPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'classPackages'), where('active', '==', true));
    const unsubscribe = onSnapshot(q, (snap) => {
      setPackages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClassPackage)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleBuy = async (pkg: ClassPackage) => {
    setBuyingId(pkg.id);
    try {
      const { data } = await createPaymentPreference({ purpose: 'classPackage', purposeId: pkg.id });
      navigation.navigate('PaymentCheckout', {
        url: data.url,
        paymentId: data.paymentId,
      });
    } catch (err: any) {
      Alert.alert('No se pudo iniciar la compra', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setBuyingId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.myPackagesButton} onPress={() => navigation.navigate('MyPackages')}>
        <Text style={styles.myPackagesText}>Ver mis paquetes</Text>
      </TouchableOpacity>

      <FlatList
        data={packages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>No hay paquetes disponibles por ahora.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.detail}>
              {item.classCount} clases · validas por {item.validityDays} dias
            </Text>
            {item.description ? <Text style={styles.detail}>{item.description}</Text> : null}
            <Text style={styles.price}>${item.price.toLocaleString('es-CL')}</Text>
            <TouchableOpacity
              style={styles.button}
              disabled={buyingId === item.id}
              onPress={() => handleBuy(item)}
            >
              <Text style={styles.buttonText}>
                {buyingId === item.id ? 'Procesando...' : 'COMPRAR'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  myPackagesButton: { padding: 14, backgroundColor: COLORS.primaryLight },
  myPackagesText: { textAlign: 'center', color: COLORS.primaryDark, fontFamily: FONTS.displaySemiBold, fontSize: 13 },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, marginBottom: 14, ...SHADOW.card },
  title: { fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text, marginBottom: 4 },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 2 },
  price: { fontFamily: FONTS.display, fontSize: 19, color: COLORS.primaryDark, marginTop: 8, marginBottom: 10 },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 12 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 13 },
});
