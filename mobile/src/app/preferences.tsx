import { Redirect } from 'expo-router';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { firestore } from '@/lib/firebase';
import { defaultPreferences, preferenceLabels, type NotificationPreferences } from '../../../src/domain/notificationPreferences';

export default function PreferencesScreen() {
  const { user, isReady } = useAuth();
  const [stored, setStored] = useState(defaultPreferences);
  const [draft, setDraft] = useState<Partial<NotificationPreferences>>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const uid = user?.id;

  useEffect(() => {
    if (!uid || !firestore) return;
    return onSnapshot(doc(firestore, 'settings', uid), value => {
      setStored({ ...defaultPreferences, ...value.data()?.preferences });
    }, () => setMessage('No se pudieron consultar tus preferencias.'));
  }, [uid]);

  if (!isReady) return <LoadingScreen />;
  if (!user) return <Redirect href="/login" />;
  const preferences = { ...stored, ...draft };

  async function save() {
    if (!uid || !firestore) return;
    setSaving(true); setMessage('');
    try {
      const ref = doc(firestore, 'settings', uid);
      const saved = await runTransaction(firestore, async transaction => {
        const current = await transaction.get(ref);
        const next = { ...defaultPreferences, ...current.data()?.preferences, ...draft };
        transaction.set(ref, { preferences: next }, { merge: true });
        return next;
      });
      setStored(saved);
      setDraft({});
      setMessage('Preferencias guardadas en tu cuenta.');
    } catch {
      setMessage('No se pudieron guardar las preferencias. Inténtalo de nuevo.');
    } finally { setSaving(false); }
  }

  return <Screen><BrandHeader role={user.role} />
    <Text style={styles.title}>Preferencias de notificaciones</Text>
    <SurfaceCard style={styles.card}>
      {(Object.keys(preferenceLabels) as (keyof NotificationPreferences)[]).filter(key => key !== 'water').map(key => <View style={styles.row} key={key}>
        <Text style={styles.label}>{preferenceLabels[key]}</Text>
        <Switch accessibilityLabel={preferenceLabels[key]} value={preferences[key]} disabled={saving || !firestore} onValueChange={value => setDraft(previous => ({ ...previous, [key]: value }))} />
      </View>)}
      <PrimaryButton label="Guardar preferencias" disabled={!firestore || !Object.keys(draft).length} loading={saving} onPress={() => void save()} />
      {!!message && <Text accessibilityLiveRegion="polite" style={styles.label}>{message}</Text>}
    </SurfaceCard>
  </Screen>;
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '900', color: colors.ink, marginBottom: spacing.lg },
  card: { gap: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  label: { color: colors.ink, flexShrink: 1, fontWeight: '700' },
});
