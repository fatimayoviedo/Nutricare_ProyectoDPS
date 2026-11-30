import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandHeader } from '@/components/ui/BrandHeader';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useMeasurements } from '@/context/MeasurementContext';
import { usePatients } from '@/context/PatientContext';
type WeightPoint = { id: string; date: string; weightKg: number };

type Period = '6 meses' | '1 año' | 'Todo';
const monthLabels = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const periods: Period[] = ['6 meses', '1 año', 'Todo'];

function WeightChart({ entries }: { entries: WeightPoint[] }) {
  if (entries.length === 0) return <Text style={styles.noData}>Aún no hay mediciones para este periodo.</Text>;
  const min = Math.min(...entries.map((entry) => entry.weightKg));
  const max = Math.max(...entries.map((entry) => entry.weightKg));
  const range = max - min || 1;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chart}>
      {entries.map(({ id, date, weightKg }) => {
        const height = 42 + ((weightKg - min) / range) * 86;
        const month = date.slice(5, 7);
        return <View key={id} style={styles.chartColumn}><Text style={styles.chartValue}>{weightKg}</Text><View style={[styles.bar, { height }]} /><Text style={styles.month}>{monthLabels[Number(month) - 1]}</Text></View>;
      })}
    </ScrollView>
  );
}

function PatientProgress() {
  const { user } = useAuth();
  const { patients } = usePatients();
  const { measurements } = useMeasurements();
  const [period, setPeriod] = useState<Period>('6 meses');
  const linked = new Set(patients.filter((item) => item.email.toLowerCase() === user?.email.toLowerCase()).map((item) => item.id));
  const recorded = measurements.filter((item) => linked.has(item.patientId)).map((item) => ({ id: item.id, date: item.date, weightKg: item.weightKg }));
  const allEntries = recorded.sort((a, b) => a.date.localeCompare(b.date));
  const today = new Date();
  const cutoff = (monthsBack: number) => {
    const date = new Date(today.getFullYear(), today.getMonth() - monthsBack + 1, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
  };
  const entries = period === '6 meses' ? allEntries.filter((item) => item.date >= cutoff(6)) : period === '1 año' ? allEntries.filter((item) => item.date >= cutoff(12)) : allEntries;
  const latest = entries.at(-1)?.weightKg ?? 0;
  const first = entries[0]?.weightKg ?? latest;
  const change = latest - first;
  const latestMeasurement = measurements.filter((item) => linked.has(item.patientId)).sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <>
      <Text style={styles.title}>Mi progreso</Text>
      <View style={styles.filter}>{periods.map((option) => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: period === option }} onPress={() => setPeriod(option)} style={[styles.filterOption, period === option && styles.filterSelected]}><Text style={[styles.filterText, period === option && styles.filterActive]}>{option}</Text></Pressable>)}</View>
      <SurfaceCard style={styles.chartCard}><View style={styles.sectionRow}><Text style={styles.cardTitle}>Peso</Text><Text style={styles.current}>{entries.length ? `${latest.toFixed(1)} kg` : '—'}</Text></View><WeightChart entries={entries} /></SurfaceCard>
      {entries.length ? <View style={styles.statRow}><SurfaceCard style={styles.statCard}><Text style={styles.label}>Cambio en {period.toLowerCase()}</Text><Text style={styles.bigValue}>{change > 0 ? '+' : ''}{change.toFixed(1)} kg</Text></SurfaceCard></View> : null}
      {latestMeasurement ? <SurfaceCard><Text style={styles.cardTitle}>IMC de la última medición</Text><Text style={styles.bmi}>{latestMeasurement.bmi}</Text><Text style={styles.label}>Registrado el {latestMeasurement.date}</Text></SurfaceCard> : null}
    </>
  );
}


function NutritionistProgress() {
  const { patients } = usePatients();
  const { measurements } = useMeasurements();
  const summaries = patients.flatMap((patient) => {
    const entries = measurements.filter((item) => item.patientId === patient.id).sort((a, b) => b.date.localeCompare(a.date));
    if (!entries.length) return [];
    const change = entries.length > 1 ? entries[0].weightKg - entries[1].weightKg : null;
    return [{ patient, current: entries[0], change }];
  });
  return <>
    <Text style={styles.title}>Estado de pacientes</Text>
    <Text style={styles.intro}>Último peso registrado y diferencia desde la medición anterior.</Text>
    {!summaries.length ? <Text style={styles.noData}>Aún no hay mediciones de pacientes.</Text> : null}
    <View style={styles.list}>{summaries.map(({ patient, current, change }) => <SurfaceCard key={patient.id}>
      <View style={styles.sectionRow}>
        <View><Text style={styles.cardTitle}>{patient.name}</Text><Text style={styles.label}>{current.date}</Text></View>
        <Text style={styles.change}>{current.weightKg} kg</Text>
      </View>
      {change !== null ? <Text style={styles.label}>{change > 0 ? '+' : ''}{change.toFixed(1)} kg desde la medición anterior</Text> : null}
    </SurfaceCard>)}</View>
  </>;
}

export default function ProgressScreen() {
  const { user } = useAuth(); if (!user) return null;
  return <Screen><BrandHeader role={user.role} />{user.role === 'patient' ? <PatientProgress /> : <NutritionistProgress />}</Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 31, fontWeight: '900', letterSpacing: -1 }, intro: { color: colors.inkMuted, marginTop: spacing.sm },
  filter: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.sm, marginVertical: spacing.lg }, filterOption: { flex: 1, alignItems: 'center', borderRadius: radius.pill, paddingVertical: spacing.sm }, filterSelected: { backgroundColor: colors.primary }, filterText: { color: colors.inkMuted }, filterActive: { color: colors.surface, fontWeight: '800' },
  chartCard: { gap: spacing.lg }, sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }, cardTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' }, current: { color: colors.primary, fontSize: 22, fontWeight: '900' },
  chart: { height: 185, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, paddingTop: spacing.lg }, chartColumn: { width: 41, alignItems: 'center', justifyContent: 'flex-end', gap: 5 }, chartValue: { color: colors.inkMuted, fontSize: 9 }, bar: { width: 18, borderRadius: radius.pill, backgroundColor: colors.primary }, month: { color: colors.inkMuted, fontSize: 10 },
  statRow: { flexDirection: 'row', gap: spacing.md, marginVertical: spacing.lg }, statCard: { flex: 1 }, label: { color: colors.inkMuted, fontSize: 13, marginTop: spacing.xs }, bigValue: { color: colors.ink, fontSize: 25, fontWeight: '900', marginTop: spacing.md },
  positiveBox: { backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm, marginBottom: spacing.lg }, positiveTitle: { color: colors.primaryDark, fontSize: 18, fontWeight: '900' }, positiveText: { color: colors.inkMuted, lineHeight: 21 },
  bmi: { color: colors.primary, fontSize: 32, fontWeight: '900', marginTop: spacing.sm }, list: { gap: spacing.md, marginVertical: spacing.lg }, change: { fontSize: 20, fontWeight: '900' },
  noData: { color: colors.inkMuted, lineHeight: 20, marginVertical: spacing.lg },
});
