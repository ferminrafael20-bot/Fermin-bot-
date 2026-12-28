import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { collection, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { useAuth } from '@/context/AuthContext';
import { Tournament, TournamentGroup, TournamentMatch } from '@/types';
import { registerForTournament, createPaymentPreference } from '@/services/api';
import { TournamentsStackParamList } from '@/navigation/TournamentsNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'TournamentDetail'>;

export default function TournamentDetailScreen({ route, navigation }: Props) {
  const { tournamentId } = route.params;
  const { firebaseUser } = useAuth();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [groups, setGroups] = useState<TournamentGroup[]>([]);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [playerNames, setPlayerNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    const unsubTournament = onSnapshot(doc(db, 'tournaments', tournamentId), (snap) => {
      setTournament(snap.exists() ? ({ id: snap.id, ...snap.data() } as Tournament) : null);
      setLoading(false);
    });
    const unsubGroups = onSnapshot(collection(db, 'tournaments', tournamentId, 'groups'), (snap) => {
      setGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentGroup)));
    });
    const unsubMatches = onSnapshot(collection(db, 'tournaments', tournamentId, 'matches'), (snap) => {
      setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentMatch)));
    });
    return () => {
      unsubTournament();
      unsubGroups();
      unsubMatches();
    };
  }, [tournamentId]);

  useEffect(() => {
    const allPlayerIds = new Set<string>();
    groups.forEach((g) => g.playerIds.forEach((p) => allPlayerIds.add(p)));
    const missing = [...allPlayerIds].filter((uid) => !(uid in playerNames));
    if (missing.length === 0) return;

    (async () => {
      const entries = await Promise.all(
        missing.map(async (uid) => {
          const snap = await getDoc(doc(db, 'users', uid));
          return [uid, snap.exists() ? (snap.data() as any).name : uid] as const;
        })
      );
      setPlayerNames((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    })();
  }, [groups, playerNames]);

  const name = (uid: string) => playerNames[uid] ?? (uid === firebaseUser?.uid ? 'Vos' : uid);

  const handleRegister = async () => {
    if (!tournament) return;
    setRegistering(true);
    try {
      await registerForTournament({ tournamentId: tournament.id });
      const payment = await createPaymentPreference({ purpose: 'tournament', purposeId: tournament.id });
      navigation.navigate('PaymentCheckout', { url: payment.data.url, paymentId: payment.data.paymentId });
    } catch (err: any) {
      Alert.alert('No se pudo anotar', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setRegistering(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }
  if (!tournament) {
    return (
      <View style={styles.center}>
        <Text>Torneo no encontrado.</Text>
      </View>
    );
  }

  const isRegistered = !!firebaseUser && tournament.participantIds.includes(firebaseUser.uid);
  const isPending = !!firebaseUser && !!tournament.pendingHolds?.[firebaseUser.uid];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.title}>{tournament.name}</Text>
      {tournament.description ? <Text style={styles.detail}>{tournament.description}</Text> : null}
      <Text style={styles.detail}>Nivel: {tournament.level}</Text>
      <Text style={styles.detail}>
        Cierre de inscripcion: {new Date(tournament.registrationDeadline).toLocaleString('es-CL')}
      </Text>
      <Text style={styles.price}>${tournament.registrationFee.toLocaleString('es-CL')}</Text>

      {tournament.status === 'open' && !isRegistered && !isPending && (
        <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={registering}>
          <Text style={styles.buttonText}>{registering ? 'Procesando...' : 'Anotarme y pagar'}</Text>
        </TouchableOpacity>
      )}
      {isPending && <Text style={styles.note}>Tu inscripcion esta pendiente de pago.</Text>}
      {isRegistered && <Text style={styles.note}>Ya estas anotado en este torneo.</Text>}

      {groups.length === 0 ? (
        <Text style={styles.detail}>Los grupos todavia no fueron generados.</Text>
      ) : (
        groups.map((group) => {
          const groupMatches = matches.filter((m) => m.groupId === group.id);
          const standingsRows = group.playerIds
            .map((playerId) => ({
              playerId,
              ...(group.standings?.[playerId] ?? { played: 0, won: 0, lost: 0, setsWon: 0, setsLost: 0, points: 0 }),
            }))
            .sort((a, b) => b.points - a.points || b.setsWon - b.setsLost - (a.setsWon - a.setsLost));

          return (
            <View key={group.id} style={styles.card}>
              <Text style={styles.sectionTitle}>{group.name}</Text>
              {standingsRows.map((row) => (
                <Text key={row.playerId} style={styles.detail}>
                  {name(row.playerId)} -- {row.won}G {row.lost}P ({row.setsWon}-{row.setsLost} sets)
                </Text>
              ))}
              <View style={{ height: 8 }} />
              {groupMatches.map((match) => (
                <Text key={match.id} style={styles.detail}>
                  {name(match.playerAId)} vs {name(match.playerBId)}
                  {match.status === 'completed' ? ` -- ${match.scoreA}-${match.scoreB}` : ' -- pendiente'}
                </Text>
              ))}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: FONTS.display, fontSize: 20, color: COLORS.text, marginBottom: 8 },
  sectionTitle: { fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text, marginBottom: 8 },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 4 },
  price: { fontFamily: FONTS.display, fontSize: 18, color: COLORS.primaryDark, marginTop: 4, marginBottom: 12 },
  note: { fontSize: 13, color: COLORS.primaryDark, fontWeight: '600', marginBottom: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, marginBottom: 14, ...SHADOW.card },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 14, marginBottom: 16 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 14 },
});
