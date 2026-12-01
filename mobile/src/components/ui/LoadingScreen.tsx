import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';

export function LoadingScreen() {
  return <View style={styles.screen}>
    <View pointerEvents="none" style={styles.upperAccent} />
    <View pointerEvents="none" style={styles.lowerAccent} />
    <View style={styles.logoFrame}>
      <Image source={require('../../../assets/images/nutricare-logo.png')} style={styles.logo} resizeMode="contain" accessible={false} />
    </View>
    <View style={styles.message}>
      <Text style={styles.tagline}>Nutrición balanceada</Text>
      <Text style={styles.headline}>Convierte cada hábito en un avance visible.</Text>
    </View>
    <ActivityIndicator color={colors.primary} />
    <Text accessibilityLiveRegion="polite" style={styles.label}>Cargando NutriCare…</Text>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E9F8F1', alignItems: 'center', justifyContent: 'center', gap: spacing.md, overflow: 'hidden' },
  upperAccent: { position: 'absolute', top: -115, left: -105, width: 330, height: 330, borderRadius: radius.pill, backgroundColor: '#E8F4D1' },
  lowerAccent: { position: 'absolute', bottom: -125, right: -120, width: 350, height: 350, borderRadius: radius.pill, backgroundColor: '#D5EEE4' },
  logoFrame: { width: 160, height: 160, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#CFE6D9', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  logo: { width: 110, height: 110 },
  message: { width: '100%', maxWidth: 410, alignItems: 'center', paddingHorizontal: spacing.xl, gap: spacing.sm, marginBottom: spacing.sm },
  tagline: { color: colors.primaryDark, backgroundColor: colors.surface, borderRadius: radius.pill, overflow: 'hidden', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, fontWeight: '800', textAlign: 'center' },
  headline: { color: colors.ink, fontSize: 25, fontWeight: '900', lineHeight: 31, textAlign: 'center' },
  label: { color: colors.inkMuted, fontWeight: '700' },
});
