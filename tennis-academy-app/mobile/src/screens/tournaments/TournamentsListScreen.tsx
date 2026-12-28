import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { Tournament } from '@/types';
import { TournamentsStackParamList } from '@/navigation/TournamentsNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'TournamentsList'>;

const STATUS_LABEL: Record<Tournament['status'], string> = {
  open: 'Inscripciones abiertas',
  groups_generated: 'En curso',
  completed: 'Finalizado',
  cancelled: 'Cancelado',
};

export default function TournamentsListScreen({ navigation }: Props) {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'tournaments'), (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Tournament))
        .filter((t) => t.status !== 'cancelled');
      setTournaments(items);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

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
      data={tournaments}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.empty}>No hay torneos por ahora.</Text>}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('TournamentDetail', { tournamentId: item.id })}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title}>{item.name}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.level.toUpperCase()}</Text>
            </View>
          </View>
          <Text style={styles.detail}>
            Inscritos: {item.participantIds.length}
            {item.maxParticipants ? `/${item.maxParticipants}` : ''}
          </Text>
          <View style={styles.row}>
            <Text style={styles.price}>${item.registrationFee.toLocaleString('es-CL')}</Text>
            <Text style={styles.status}>{STATUS_LABEL[item.status]}</Text>
          </View>
        </TouchableOpacity>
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
  badge: { backgroundColor: COLORS.ink, borderRadius: RADIUS.pill, paddingVertical: 3, paddingHorizontal: 10 },
  badgeText: { fontSize: 10, fontWeight: '700', color: COLORS.accent },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  price: { fontFamily: FONTS.display, fontSize: 18, color: COLORS.primaryDark },
  status: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
});
