// Tokens compartidos del estilo "Moderno/Deportivo" (paleta oficial de la academia:
// morado, lima, negro, blanco). Centralizar esto evita repetir los mismos hex en cada
// pantalla y hace que un ajuste de paleta futuro sea un cambio en un solo lugar.
export const COLORS = {
  primary: '#9e65d6',
  primaryDark: '#702fb0',
  primaryLight: '#ede3f7',
  accent: '#c3d925', // lima -- siempre como fondo con texto oscuro, nunca como texto sobre blanco
  ink: '#1a1a1a', // "negro" de marca, usado para texto fuerte y tarjetas oscuras
  text: '#1a1a1a',
  textMuted: '#5c5c5c',
  textOnDark: '#b7b2c0',
  background: '#f6f4fa',
  surface: '#ffffff',
  border: '#ececec',
  danger: '#b71c1c',
};

export const RADIUS = { sm: 8, md: 12, lg: 18, pill: 999 };

export const SHADOW = {
  card: {
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
};

// Poppins (via @expo-google-fonts/poppins, cargada en App.tsx) para titulares con
// personalidad; el texto de cuerpo se queda con la fuente del sistema, mas legible en
// bloques largos.
export const FONTS = {
  display: 'Poppins_800ExtraBold',
  displayBold: 'Poppins_700Bold',
  displaySemiBold: 'Poppins_600SemiBold',
};
