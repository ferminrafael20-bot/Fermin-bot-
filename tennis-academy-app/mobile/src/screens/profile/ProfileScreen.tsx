import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '@/context/AuthContext';
import { ProfileStackParamList } from '@/navigation/ProfileNavigator';
import { COLORS, FONTS, RADIUS, SHADOW } from '@/theme';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Profile'>;

export default function ProfileScreen({ navigation }: Props) {
  const { profile, firebaseUser, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert('Cerrar sesion', 'Seguro que quieres salir?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesion', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.name}>{profile?.name ?? firebaseUser?.email}</Text>
        <Text style={styles.detail}>{profile?.email}</Text>
        {profile?.phone ? <Text style={styles.detail}>{profile.phone}</Text> : null}
        <Text style={styles.detail}>Rol: {profile?.role ?? 'student'}</Text>
      </View>

      <TouchableOpacity
        style={styles.historyButton}
        onPress={() => navigation.navigate('PaymentHistory')}
      >
        <Text style={styles.historyButtonText}>Historial de pagos</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.button} onPress={handleSignOut}>
        <Text style={styles.buttonText}>Cerrar sesion</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: COLORS.background },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 20, marginBottom: 20, ...SHADOW.card },
  name: { fontFamily: FONTS.display, fontSize: 20, color: COLORS.text, marginBottom: 6 },
  detail: { fontSize: 14, color: COLORS.textMuted, marginBottom: 4 },
  historyButton: { backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.md, padding: 14, marginBottom: 12 },
  historyButtonText: { color: COLORS.primaryDark, textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 13 },
  button: { backgroundColor: COLORS.danger, borderRadius: RADIUS.md, padding: 14 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 13 },
});
