import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { colors, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types/auth';

export default function SelectRoleScreen() {
  const { user, isReady, pendingGoogleProfile, completeGoogleProfile, logout } = useAuth();
  const [role, setRole] = useState<UserRole | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!isReady) return <LoadingScreen />;
  if (!pendingGoogleProfile) return <Redirect href={user ? '/(tabs)' : '/login'} />;

  async function finish() {
    if (!role) return;
    setBusy(true);
    setError('');
    try { await completeGoogleProfile(role); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se guardó el tipo de cuenta.'); }
    finally { setBusy(false); }
  }

  return (
    <Screen>
      <BrandHeader />
      <View style={styles.content}>
        <Text style={styles.title}>Elige tu tipo de cuenta</Text>
        <Text style={styles.email}>{pendingGoogleProfile.email}</Text>
        <PrimaryButton label="Soy paciente" variant={role === 'patient' ? 'lime' : 'secondary'} accessibilityState={{ selected: role === 'patient' }} disabled={busy} onPress={() => setRole('patient')} />
        <PrimaryButton label="Soy nutricionista" variant={role === 'nutritionist' ? 'lime' : 'secondary'} accessibilityState={{ selected: role === 'nutritionist' }} disabled={busy} onPress={() => setRole('nutritionist')} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <PrimaryButton label="Continuar" loading={busy} disabled={!role} onPress={() => void finish()} />
        <PrimaryButton label="Usar otra cuenta" variant="secondary" disabled={busy} onPress={() => void logout().catch(() => setError('No se pudo cerrar la sesión.'))} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, marginTop: spacing.xl },
  title: { color: colors.ink, fontSize: 30, fontWeight: '900' },
  email: { color: colors.inkMuted, marginBottom: spacing.sm },
  error: { color: colors.danger },
});
