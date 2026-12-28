import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '@/context/AuthContext';
import { AuthStackParamList } from '@/navigation/AuthNavigator';
import { COLORS, FONTS, RADIUS } from '@/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation }: Props) {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!email) {
      Alert.alert('Falta tu correo', 'Ingresa el correo con el que te registraste.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(email.trim());
      Alert.alert(
        'Revisa tu correo',
        'Si la cuenta existe, te enviamos un email para restablecer tu contrasena.',
        [{ text: 'Ok', onPress: () => navigation.navigate('Login') }]
      );
    } catch (err: any) {
      Alert.alert('No se pudo enviar el correo', err?.message ?? 'Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recuperar contrasena</Text>
      <Text style={styles.subtitle}>
        Ingresa tu correo y te enviaremos un enlace para crear una contrasena nueva.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Correo electronico"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={submitting}>
        <Text style={styles.buttonText}>{submitting ? 'Enviando...' : 'Enviar enlace'}</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Login')}>
        <Text style={styles.link}>Volver a iniciar sesion</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: COLORS.surface },
  title: { fontFamily: FONTS.display, fontSize: 24, color: COLORS.primaryDark, textAlign: 'center' },
  subtitle: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 32 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 14,
    fontSize: 16,
  },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 15, marginTop: 8 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 15 },
  link: { color: COLORS.primaryDark, textAlign: 'center', marginTop: 20, fontWeight: '600' },
});
