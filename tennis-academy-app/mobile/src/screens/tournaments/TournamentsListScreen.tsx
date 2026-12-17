import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { Tournament } from '@/types';
import { TournamentsStackParamList } from '@/navigation/TournamentsNavigator';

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
        <ActivityIndicator size="large" color="#9e65d6" />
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
          <Text style={styles.title}>{item.name}</Text>
          <Text style={styles.detail}>Nivel: {item.level}</Text>
          <Text style={styles.detail}>
            Inscritos: {item.participantIds.length}
            {item.maxParticipants ? `/${item.maxParticipants}` : ''}
          </Text>
          <Text style={styles.price}>${item.registrationFee.toLocaleString('es-CL')}</Text>
          <Text style={styles.status}>{STATUS_LABEL[item.status]}</Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { textAlign: 'center', color: '#777', marginTop: 40 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 14, elevation: 2 },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  detail: { fontSize: 13, color: '#555', marginBottom: 2 },
  price: { fontSize: 16, fontWeight: '700', color: '#9e65d6', marginTop: 8, marginBottom: 4 },
  status: { fontSize: 12, color: '#777' },
});
