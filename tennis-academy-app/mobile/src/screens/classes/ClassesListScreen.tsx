import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { ClassSlot } from '@/types';
import { bookClass, createPaymentPreference } from '@/services/api';
import { ClassesStackParamList } from '@/navigation/ClassesNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<ClassesStackParamList, 'ClassesList'>;

export default function ClassesListScreen({ navigation }: Props) {
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'classSlots'),
      where('status', '==', 'open'),
      orderBy('date', 'asc')
    );
    const unsubscribe = onSnapshot(q, (snap) => {
      setSlots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClassSlot)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleBook = async (slot: ClassSlot) => {
    setBookingId(slot.id);
    try {
      const { data } = await bookClass({ slotId: slot.id });
      if (data.waitlisted) {
        Alert.alert(
          'Lista de espera',
          'Esta clase esta llena. Te anotamos en la lista de espera -- si se libera un cupo, lo veras en "Mis clases" para pagarlo.'
        );
        return;
      }
      const payment = await createPaymentPreference({
        purpose: 'class',
        purposeId: data.bookingId!,
      });
      navigation.navigate('PaymentCheckout', {
        url: payment.data.url,
        paymentId: payment.data.paymentId,
      });
    } catch (err: any) {
      Alert.alert('No se pudo reservar', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setBookingId(null);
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
      <TouchableOpacity style={styles.myBookingsButton} onPress={() => navigation.navigate('MyBookings')}>
        <Text style={styles.myBookingsText}>Ver mis clases reservadas</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.packagesButton} onPress={() => navigation.navigate('Packages')}>
        <Text style={styles.packagesText}>Comprar paquete de clases</Text>
      </TouchableOpacity>

      <FlatList
        data={slots}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>No hay clases disponibles por ahora.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.level.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.detail}>{item.date} · {item.startTime}-{item.endTime}</Text>
            <Text style={styles.detail}>Profesor: {item.coachName}</Text>
            <Text style={styles.detail}>Cupos: {item.bookedBy.length}/{item.capacity}</Text>
            <View style={styles.row}>
              <Text style={styles.price}>${item.price.toLocaleString('es-CL')}</Text>
              <TouchableOpacity
                style={styles.button}
                disabled={bookingId === item.id}
                onPress={() => handleBook(item)}
              >
                <Text style={styles.buttonText}>
                  {bookingId === item.id
                    ? 'Procesando...'
                    : item.bookedBy.length >= item.capacity
                    ? 'LISTA DE ESPERA'
                    : 'RESERVAR'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  myBookingsButton: { padding: 14, backgroundColor: COLORS.primaryLight },
  myBookingsText: { textAlign: 'center', color: COLORS.primaryDark, fontFamily: FONTS.displaySemiBold, fontSize: 13 },
  packagesButton: { padding: 14, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  packagesText: { textAlign: 'center', color: COLORS.primaryDark, fontFamily: FONTS.displaySemiBold, fontSize: 13 },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, marginBottom: 14, ...SHADOW.card },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
  title: { flex: 1, fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text },
  badge: { backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.pill, paddingVertical: 3, paddingHorizontal: 10 },
  badgeText: { fontSize: 10, fontWeight: '700', color: COLORS.primaryDark },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  price: { fontFamily: FONTS.display, fontSize: 19, color: COLORS.primaryDark },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 11, paddingHorizontal: 18 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 12 },
});
