import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { useAuth } from '@/context/AuthContext';
import { TrainingGroup } from '@/types';
import { joinTrainingGroup, leaveTrainingGroup, createPaymentPreference } from '@/services/api';
import { GroupsStackParamList } from '@/navigation/GroupsNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<GroupsStackParamList, 'GroupsList'>;

export default function GroupsListScreen({ navigation }: Props) {
  const { firebaseUser } = useAuth();
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'trainingGroups'), (snap) => {
      setGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TrainingGroup)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const isMember = (group: TrainingGroup) => !!firebaseUser && group.memberIds.includes(firebaseUser.uid);
  const isPending = (group: TrainingGroup) =>
    !!firebaseUser && (group.pendingMemberIds || []).includes(firebaseUser.uid);

  const handlePay = async (group: TrainingGroup) => {
    setBusyId(group.id);
    try {
      const payment = await createPaymentPreference({
        purpose: 'group',
        purposeId: group.id,
      });
      navigation.navigate('PaymentCheckout', {
        url: payment.data.url,
        paymentId: payment.data.paymentId,
      });
    } catch (err: any) {
      Alert.alert('No se pudo iniciar el pago', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setBusyId(null);
    }
  };

  const handleJoin = async (group: TrainingGroup) => {
    setBusyId(group.id);
    try {
      const { data } = await joinTrainingGroup({ groupId: group.id });
      if (data.waitlisted) {
        Alert.alert(
          'Lista de espera',
          'Este grupo esta lleno. Te anotamos en la lista de espera -- si se libera un cupo, podras pagarlo desde aqui.'
        );
        return;
      }
      await handlePay(group);
    } catch (err: any) {
      Alert.alert('No se pudo anotar', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLeave = (group: TrainingGroup) => {
    Alert.alert('Salir del grupo', `Seguro que quieres salir de "${group.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Salir',
        style: 'destructive',
        onPress: async () => {
          setBusyId(group.id);
          try {
            await leaveTrainingGroup({ groupId: group.id });
          } catch (err: any) {
            Alert.alert('No se pudo salir del grupo', err?.message ?? 'Intenta nuevamente.');
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={{ padding: 16 }}
      data={groups}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.empty}>Aun no hay grupos de entrenamiento creados.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{item.name}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.level.toUpperCase()}</Text>
            </View>
          </View>
          <Text style={styles.detail}>Profesor: {item.coachName}</Text>
          <Text style={styles.detail}>{item.schedule}</Text>
          <Text style={styles.detail}>Cupos: {item.memberIds.length}/{item.capacity}</Text>
          <View style={styles.row}>
            <Text style={styles.price}>${item.monthlyPrice.toLocaleString('es-CL')}<Text style={styles.priceUnit}> /mes</Text></Text>
            {isMember(item) ? (
              <TouchableOpacity style={styles.dangerButton} disabled={busyId === item.id} onPress={() => handleLeave(item)}>
                <Text style={styles.buttonText}>{busyId === item.id ? 'Procesando...' : 'SALIR'}</Text>
              </TouchableOpacity>
            ) : isPending(item) ? (
              <TouchableOpacity style={styles.button} disabled={busyId === item.id} onPress={() => handlePay(item)}>
                <Text style={styles.buttonText}>{busyId === item.id ? 'Procesando...' : 'PAGAR AHORA'}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.button}
                disabled={busyId === item.id}
                onPress={() => handleJoin(item)}
              >
                <Text style={styles.buttonText}>
                  {busyId === item.id
                    ? 'Procesando...'
                    : item.memberIds.length + (item.pendingMemberIds?.length ?? 0) >= item.capacity
                    ? 'LISTA DE ESPERA'
                    : 'ANOTARME'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, marginBottom: 14, ...SHADOW.card },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
  title: { flex: 1, fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text },
  badge: { backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.pill, paddingVertical: 3, paddingHorizontal: 10 },
  badgeText: { fontSize: 10, fontWeight: '700', color: COLORS.primaryDark },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  price: { fontFamily: FONTS.display, fontSize: 19, color: COLORS.primaryDark },
  priceUnit: { fontFamily: FONTS.displaySemiBold, fontSize: 12, color: COLORS.textMuted },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 11, paddingHorizontal: 16 },
  dangerButton: { backgroundColor: COLORS.danger, borderRadius: RADIUS.md, paddingVertical: 11, paddingHorizontal: 16 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 12 },
});
