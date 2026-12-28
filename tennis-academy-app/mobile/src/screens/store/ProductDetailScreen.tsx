import React, { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Linking } from 'react-native';
import { doc, getDoc } from 'firebase/firestore';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { db } from '@/firebase/config';
import { Product } from '@/types';
import { StoreStackParamList } from '@/navigation/StoreNavigator';
import { COLORS, FONTS, RADIUS } from '@/theme';

type Props = NativeStackScreenProps<StoreStackParamList, 'ProductDetail'>;

export default function ProductDetailScreen({ route }: Props) {
  const { productId } = route.params;
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const snap = await getDoc(doc(db, 'products', productId));
      if (snap.exists()) setProduct({ id: snap.id, ...snap.data() } as Product);
      setLoading(false);
    })();
  }, [productId]);

  const handleVisitListing = () => {
    if (!product) return;
    const url = product.affiliateUrl || product.mlUrl;
    Linking.openURL(url).catch(() => Alert.alert('No se pudo abrir el enlace', 'Intenta nuevamente.'));
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.center}>
        <Text>Producto no encontrado.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Image source={{ uri: product.imageUrl }} style={styles.image} resizeMode="cover" />
      <View style={{ padding: 16 }}>
        <Text style={styles.title}>{product.title}</Text>
        <Text style={styles.price}>
          {product.currency} {product.price.toLocaleString('es-CL')}
        </Text>
        <Text style={styles.detail}>Categoria: {product.category}</Text>
        <Text style={styles.sourceNote}>Producto obtenido desde Mercado Libre. El stock y precio pueden variar.</Text>

        <TouchableOpacity style={styles.button} onPress={handleVisitListing}>
          <Text style={styles.buttonText}>Comprar en Mercado Libre</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  image: { width: '100%', height: 260, backgroundColor: '#eee' },
  title: { fontFamily: FONTS.display, fontSize: 20, color: COLORS.text, marginBottom: 8 },
  price: { fontFamily: FONTS.display, fontSize: 22, color: COLORS.primaryDark, marginBottom: 12 },
  detail: { fontSize: 14, color: COLORS.textMuted, marginBottom: 4 },
  sourceNote: { fontSize: 12, color: '#999', marginTop: 8, marginBottom: 20 },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 15 },
  buttonText: { color: '#fff', textAlign: 'center', fontFamily: FONTS.displaySemiBold, fontSize: 15 },
});
