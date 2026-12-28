import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { useAuth } from '@/context/AuthContext';
import { PaymentPurpose, PaymentStatus } from '@/types';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

interface PaymentRecord {
  id: string;
  purpose: PaymentPurpose;
  amount: number;
  status: PaymentStatus;
  createdAt: { toDate: () => Date } | null;
}

const PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  class: 'Clase individual',
  group: 'Grupo de entrenamiento',
  subscription: 'Suscripcion',
  subscriptionChange: 'Cambio de plan',
  classPackage: 'Paquete de clases',
  tournament: 'Inscripcion a torneo',
};

const STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pendiente',
  authorized: 'Aprobado',
  failed: 'Rechazado',
  refunded: 'Reembolsado',
};

const STATUS_COLORS: Record<PaymentStatus, string> = {
  pending: '#b8860b',
  authorized: '#2e7d32',
  failed: '#b71c1c',
  refunded: '#555',
};

export default function PaymentHistoryScreen() {
  const { firebaseUser } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', firebaseUser.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snap) => {
      setPayments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentRecord)));
      setLoading(false);
    });
    return unsubscribe;
  }, [firebaseUser]);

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
      data={payments}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.empty}>Todavia no tienes pagos registrados.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.title}>{PURPOSE_LABELS[item.purpose] ?? item.purpose}</Text>
          <Text style={styles.detail}>
            {item.createdAt?.toDate().toLocaleDateString('es-CL') ?? ''}
          </Text>
          <View style={styles.row}>
            <Text style={styles.amount}>${item.amount.toLocaleString('es-CL')}</Text>
            <Text style={[styles.status, { color: STATUS_COLORS[item.status] }]}>
              {STATUS_LABELS[item.status] ?? item.status}
            </Text>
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
  title: { fontFamily: FONTS.displayBold, fontSize: 16, color: COLORS.text, marginBottom: 4 },
  detail: { fontSize: 13, color: COLORS.textMuted, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  amount: { fontFamily: FONTS.display, fontSize: 16, color: COLORS.primaryDark },
  status: { fontSize: 14, fontWeight: '700' },
});
