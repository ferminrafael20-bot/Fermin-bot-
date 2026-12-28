import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

export default function HomeScreen() {
  const { profile } = useAuth();

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={styles.hero}>
        <View style={styles.heroCircle} />
        <Text style={styles.eyebrow}>RD Tennis Academy</Text>
        <Text style={styles.greeting}>Hola, {profile?.name?.split(' ')[0] ?? 'jugador/a'}</Text>
      </View>

      <View style={{ padding: 20, paddingTop: 8, gap: 16 }}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tu suscripcion</Text>
          {profile?.subscriptionActive ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>PLAN {profile.subscriptionPlan?.toUpperCase()} ACTIVO</Text>
            </View>
          ) : null}
          <Text style={styles.cardBody}>
            {profile?.subscriptionActive
              ? 'Tienes descuentos en clases y marcas afiliadas.'
              : 'Aun no tienes una suscripcion activa. Suscribete para obtener descuentos.'}
          </Text>
        </View>

        <View style={[styles.card, styles.cardDark]}>
          <Text style={[styles.cardTitle, styles.cardTitleOnDark]}>Que puedes hacer aqui</Text>
          <Text style={styles.cardBodyOnDark}>• Reservar y pagar clases individuales</Text>
          <Text style={styles.cardBodyOnDark}>• Mover o cancelar una clase ya reservada</Text>
          <Text style={styles.cardBodyOnDark}>• Anotarte en grupos de entrenamiento</Text>
          <Text style={styles.cardBodyOnDark}>• Anotarte a torneos de la academia</Text>
          <Text style={styles.cardBodyOnDark}>• Suscribirte para obtener descuentos</Text>
          <Text style={styles.cardBodyOnDark}>• Ver articulos de tenis en la tienda</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  hero: {
    backgroundColor: COLORS.primary,
    paddingTop: 64,
    paddingBottom: 32,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  heroCircle: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: 'rgba(195,217,37,0.18)',
  },
  eyebrow: {
    fontFamily: FONTS.displayBold,
    fontSize: 12,
    letterSpacing: 2,
    color: COLORS.accent,
    marginBottom: 6,
  },
  greeting: { fontFamily: FONTS.display, fontSize: 26, color: '#fff' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    ...SHADOW.card,
  },
  cardDark: { backgroundColor: COLORS.ink },
  cardTitle: { fontFamily: FONTS.displayBold, fontSize: 16, marginBottom: 10, color: COLORS.primaryDark },
  cardTitleOnDark: { color: '#fff' },
  cardBody: { fontSize: 14, color: COLORS.textMuted, marginBottom: 4, lineHeight: 20 },
  cardBodyOnDark: { fontSize: 14, color: COLORS.textOnDark, marginBottom: 6, lineHeight: 20 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.pill,
    paddingVertical: 4,
    paddingHorizontal: 11,
    marginBottom: 10,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#141400' },
});
