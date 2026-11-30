import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { cloudReady, decode, watchMobileRecords, type MobileCloudRecord, type MobileRecordKind } from '@/lib/cloudRecords';

const labels: Record<MobileRecordKind, string> = {
  patients: 'Expediente', measurements: 'Medición', consultations: 'Consulta',
  plans: 'Plan nutricional', photos: 'Fotografía', habits: 'Hábitos diarios',
};

function recordDetail(record: MobileCloudRecord) {
  const data = decode<Record<string, unknown>>(record);
  switch (record.kind) {
    case 'patients': return [data.name, data.objective].filter(Boolean).join(' · ');
    case 'measurements': return `${data.date} · ${data.weightKg} kg · IMC ${data.bmi}`;
    case 'consultations': return [data.date, data.type, data.notes].filter(Boolean).join(' · ');
    case 'plans': return [data.planMonth, data.title].filter(Boolean).join(' · ');
    case 'photos': return String(data.comment || 'Sin comentario');
    case 'habits': return `${data.date} · ${Array.isArray(data.completed) ? data.completed.length : 0} de ${data.mealCount ?? 0} comidas`;
  }
}

export default function HistoryScreen() {
  const { user, isReady } = useAuth();
  const [items, setItems] = useState<MobileCloudRecord[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'Todos' | 'Vigentes' | 'Archivados'>('Todos');

  useEffect(() => {
    if (!user || !cloudReady()) return;
    return watchMobileRecords(undefined, user.role === 'patient',
      records => { setItems(records); setLoading(false); },
      () => { setError('No se pudo consultar el historial.'); setLoading(false); }, true);
  }, [user]);

  if (!isReady || (user && cloudReady() && loading)) return <LoadingScreen />;
  if (!user) return <Redirect href="/login" />;
  const visible = items.filter(item => tab === 'Todos' || item.archived === (tab === 'Archivados'));

  return <Screen><BrandHeader role={user.role} />
    <Text style={styles.title}>Historial de registros</Text>
    <View style={styles.filters}>{(['Todos', 'Vigentes', 'Archivados'] as const).map(filter =>
      <PrimaryButton key={filter} label={filter} variant={tab === filter ? 'lime' : 'secondary'} style={styles.filter} onPress={() => setTab(filter)} />)}</View>
    {!!error && <Text accessibilityRole="alert" style={styles.detail}>{error}</Text>}
    {!visible.length && !error && <Text style={styles.detail}>No hay registros con este filtro.</Text>}
    <View style={styles.cards}>{visible.map(record => <SurfaceCard key={record.id} style={styles.card}>
      <Text style={styles.label}>{labels[record.kind]} · {record.archived ? 'Archivado' : 'Vigente'}</Text>
      <Text style={styles.detail}>{recordDetail(record)}</Text>
      <Text style={styles.detail}>Actualizado el {new Date(record.updatedAt).toLocaleDateString('es-SV')}</Text>
    </SurfaceCard>)}</View>
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontWeight: '900', fontSize: 29, marginBottom: spacing.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  filter: { flexGrow: 1 },
  cards: { gap: spacing.md },
  card: { gap: spacing.sm },
  label: { color: colors.ink, fontWeight: '800' },
  detail: { color: colors.inkMuted },
});
