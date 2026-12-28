import { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { COLORS, FONTS } from '@/theme';

// Header compartido por todos los stacks de la app (menos Auth, que no muestra header).
export const stackScreenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: COLORS.primary },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontFamily: FONTS.displaySemiBold, fontSize: 17 },
  headerShadowVisible: false,
};
