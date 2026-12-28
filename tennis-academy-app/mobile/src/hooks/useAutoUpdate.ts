import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

// Busca una actualizacion OTA compatible apenas arranca la app y, si hay una, la
// descarga y reinicia sola -- asi la mayoria de los cambios (todo lo que no agregue un
// modulo nativo nuevo, ver README) le llega al alumno sin que tenga que instalar un APK
// nuevo. No hace nada en Expo Go, en modo desarrollo, ni en la version web (expo-updates
// solo existe en un build nativo de produccion).
export function useAutoUpdate() {
  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return;

    (async () => {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch {
        // Sin conexion u otro error -- seguimos con la version ya instalada, sin
        // molestar al usuario.
      }
    })();
  }, []);
}
