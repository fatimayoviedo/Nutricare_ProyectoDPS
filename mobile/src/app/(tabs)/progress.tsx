import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandHeader } from '@/components/ui/BrandHeader';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useMeasurements } from '@/context/MeasurementContext';
import { usePatients } from '@/context/PatientContext';
import type { OfficeMeasurement } from '@/types/measurement';

type ChartPoint = { id: string; date: string; value: number };
const chartMeasurements = [
  { key: 'weightKg', label: 'Peso', unit: 'kg' },
  { key: 'bmi', label: 'IMC', unit: '' },
  { key: 'bodyFatPercentage', label: 'Grasa corporal', unit: '%' },
  { key: 'muscleMassPercentage', label: 'Masa muscular', unit: '%' },
  { key: 'metabolicAge', label: 'Edad metabólica', unit: 'años' },
  { key: 'heightCm', label: 'Estatura', unit: 'cm' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm' },
  { key: 'abdomenCm', label: 'Abdomen', unit: 'cm' },
  { key: 'armCm', label: 'Brazo', unit: 'cm' },
  { key: 'hipCm', label: 'Cadera', unit: 'cm' },
] as const;
type ChartMeasurement = typeof chartMeasurements[number];

function formatChartValue(value: number, unit: string) {
  return [measurementNumber.format(value), unit].filter(Boolean).join(' ');
}

type Period = '6 meses' | '1 año' | 'Global';
const monthLabels = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const periods: Period[] = ['6 meses', '1 año', 'Global'];

function MeasurementChart({ entries, unit }: { entries: ChartPoint[]; unit: string }) {
  if (entries.length === 0) return <Text style={styles.noData}>No hay valores registrados para esta medida en el periodo seleccionado.</Text>;
  const min = Math.min(...entries.map((entry) => entry.value));
  const max = Math.max(...entries.map((entry) => entry.value));
  const range = max - min || 1;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chart}>
      {entries.map(({ id, date, value }) => {
        const height = 42 + ((value - min) / range) * 86;
        const month = date.slice(5, 7);
        return <View key={id} accessible accessibilityLabel={formatMeasurementDate(date) + ', ' + formatChartValue(value, unit)} style={styles.chartColumn}><Text style={styles.chartValue}>{measurementNumber.format(value)}</Text><View style={[styles.bar, { height }]} /><Text style={styles.month}>{Number(date.slice(8, 10))} {monthLabels[Number(month) - 1]}</Text></View>;
      })}
    </ScrollView>
  );
}

const measurementDate = new Intl.DateTimeFormat('es-SV', { dateStyle: 'long' });
const measurementNumber = new Intl.NumberFormat('es-SV', { maximumFractionDigits: 2 });

function formatMeasurementDate(value: string) {
  const date = new Date(value.slice(0, 10) + 'T12:00:00');
  return Number.isNaN(date.getTime()) ? value : measurementDate.format(date);
}

function MeasurementCard({ measurement }: { measurement: OfficeMeasurement }) {
  const [expanded, setExpanded] = useState(false);
  const date = formatMeasurementDate(measurement.date);
  const indicators = [
    { name: 'Estatura', value: measurement.heightCm, unit: 'cm' },
    { name: 'Grasa corporal', value: measurement.bodyFatPercentage, unit: '%' },
    { name: 'Masa muscular', value: measurement.muscleMassPercentage, unit: '%' },
    { name: 'Edad metabólica', value: measurement.metabolicAge, unit: 'años' },
    { name: 'Cintura', value: measurement.waistCm, unit: 'cm' },
    { name: 'Abdomen', value: measurement.abdomenCm, unit: 'cm' },
    { name: 'Brazo', value: measurement.armCm, unit: 'cm' },
    { name: 'Cadera', value: measurement.hipCm, unit: 'cm' },
    ...(measurement.additionalMeasurements ?? []),
  ].filter((indicator) => typeof indicator.value === 'number' && Number.isFinite(indicator.value));

  return <SurfaceCard style={styles.measurementCard}>
    <Text style={styles.measurementDate}>{date}</Text>
    <View style={styles.measurementSummary}>
      <Text style={styles.measurementValue}>{measurementNumber.format(measurement.weightKg)} kg</Text>
      {Number.isFinite(measurement.bmi) ? <Text style={styles.label}>IMC {measurementNumber.format(measurement.bmi)}</Text> : null}
    </View>
    {indicators.length > 0 ? <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
      accessibilityLabel={(expanded ? 'Ocultar medidas registradas del ' : 'Ver medidas registradas del ') + date}
      onPress={() => setExpanded(!expanded)} style={styles.measurementToggle}>
      <Text style={styles.measurementToggleText}>{expanded ? 'Ocultar medidas registradas' : 'Ver medidas registradas'}</Text>
    </Pressable> : null}
    {expanded ? <View style={styles.indicatorList}>
      {indicators.map(({ name, value, unit }, index) => <View key={name + index} style={styles.indicatorRow}>
        <Text style={styles.indicatorName}>{name}</Text>
        <Text style={styles.indicatorValue}>{measurementNumber.format(value!)} {unit}</Text>
      </View>)}
    </View> : null}
  </SurfaceCard>;
}

function PatientProgress() {
  const { user } = useAuth();
  const { patients } = usePatients();
  const { measurements, isReady } = useMeasurements();
  const [period, setPeriod] = useState<Period>('6 meses');
  const [measure, setMeasure] = useState<ChartMeasurement>(chartMeasurements[0]);
  const linked = new Set(patients.filter((item) => item.email.toLowerCase() === user?.email.toLowerCase()).map((item) => item.id));
  const allEntries = measurements.filter((item) => linked.has(item.patientId)).sort((a, b) => a.date.localeCompare(b.date));
  const today = new Date();
  const cutoff = (monthsBack: number) => {
    const date = new Date(today.getFullYear(), today.getMonth() - monthsBack + 1, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
  };
  const entries = period === '6 meses' ? allEntries.filter((item) => item.date >= cutoff(6)) : period === '1 año' ? allEntries.filter((item) => item.date >= cutoff(12)) : allEntries;
  const chartEntries = entries.flatMap(({ id, date, [measure.key]: value }) =>
    typeof value === 'number' && Number.isFinite(value) ? [{ id, date, value }] : []);
  const latest = chartEntries.at(-1)?.value;
  const change = latest === undefined || chartEntries.length < 2 ? null : latest - chartEntries[0].value;
  const latestMeasurement = allEntries.at(-1);
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>Mi progreso</Text>
      <Text style={styles.intro}>Revisa cómo han cambiado tus mediciones a lo largo del tiempo.</Text>
      <View style={styles.filter}>{periods.map((option) => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: period === option }} onPress={() => setPeriod(option)} style={[styles.filterOption, period === option && styles.filterSelected]}><Text style={[styles.filterText, period === option && styles.filterActive]}>{option}</Text></Pressable>)}</View>
      <SurfaceCard style={styles.chartCard}>
        <Text style={styles.cardTitle}>Medida para graficar</Text>
        <View style={styles.measureOptions}>
          {chartMeasurements.map((option) => <Pressable key={option.key} accessibilityRole="button"
            accessibilityState={{ selected: measure.key === option.key }} onPress={() => setMeasure(option)}
            style={[styles.measureOption, measure.key === option.key && styles.filterSelected]}>
            <Text style={[styles.filterText, measure.key === option.key && styles.filterActive]}>{option.label}</Text>
          </Pressable>)}
        </View>
        <View style={styles.sectionRow}><Text style={styles.cardTitle}>{measure.label}</Text><Text style={styles.current}>{latest === undefined ? '—' : formatChartValue(latest, measure.unit)}</Text></View>
        <MeasurementChart entries={chartEntries} unit={measure.unit} />
      </SurfaceCard>
      {change !== null ? <View style={styles.statRow}><SurfaceCard style={styles.statCard}><Text style={styles.label}>{period === 'Global' ? 'Cambio Global' : 'Cambio en ' + period.toLowerCase()}</Text><Text style={styles.cardTitle}>{measure.label}</Text><Text style={styles.bigValue}>{change > 0 ? '+' : ''}{formatChartValue(change, measure.key === 'bmi' ? 'puntos de IMC' : measure.unit === '%' ? 'puntos porcentuales' : measure.unit)}</Text></SurfaceCard></View> : null}
      {latestMeasurement ? <SurfaceCard style={styles.bmiCard}><Text style={styles.cardTitle}>IMC de la última medición</Text><Text style={styles.bmi}>{latestMeasurement.bmi}</Text><Text style={styles.label}>Registrado el {formatMeasurementDate(latestMeasurement.date)}</Text></SurfaceCard> : null}
      <Text accessibilityRole="header" style={styles.historyTitle}>Historial de mediciones</Text>
      <Text style={styles.intro}>Consulta los registros del periodo seleccionado y sus medidas registradas.</Text>
      {entries.length ? <View style={styles.list}>
        {[...entries].reverse().map((measurement) => <MeasurementCard key={measurement.id} measurement={measurement} />)}
      </View> : <Text style={styles.noData}>{isReady ? 'No hay mediciones en este periodo. Selecciona Global para revisar otras fechas.' : 'Cargando mediciones…'}</Text>}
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
  measureOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  measureOption: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, minHeight: 44, justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.surface },
  chartCard: { gap: spacing.lg, backgroundColor: '#E7F5EE', borderColor: '#CFE6D9' }, sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }, cardTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' }, current: { color: colors.primary, fontSize: 22, fontWeight: '900' },
  chart: { height: 185, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, paddingTop: spacing.lg }, chartColumn: { width: 41, alignItems: 'center', justifyContent: 'flex-end', gap: 5 }, chartValue: { color: colors.inkMuted, fontSize: 9 }, bar: { width: 18, borderRadius: radius.pill, backgroundColor: colors.primary }, month: { color: colors.inkMuted, fontSize: 10 },
  statRow: { flexDirection: 'row', gap: spacing.md, marginVertical: spacing.lg }, statCard: { flex: 1, backgroundColor: '#F3F7EA', borderColor: '#E0E8D2' }, label: { color: colors.inkMuted, fontSize: 13, marginTop: spacing.xs }, bigValue: { color: colors.ink, fontSize: 25, fontWeight: '900', marginTop: spacing.md },
  positiveBox: { backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm, marginBottom: spacing.lg }, positiveTitle: { color: colors.primaryDark, fontSize: 18, fontWeight: '900' }, positiveText: { color: colors.inkMuted, lineHeight: 21 },
  bmiCard: { backgroundColor: '#EAF4F1', borderColor: '#D5E8E1' },
  bmi: { color: colors.primary, fontSize: 32, fontWeight: '900', marginTop: spacing.sm }, list: { gap: spacing.md, marginVertical: spacing.lg }, change: { fontSize: 20, fontWeight: '900' },
  historyTitle: { color: colors.ink, fontWeight: '900', fontSize: 21, marginTop: spacing.xl },
  measurementCard: { gap: spacing.sm, backgroundColor: '#F6FAF4', borderColor: '#D9E8DB', borderLeftWidth: 4, borderLeftColor: colors.primary }, measurementDate: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  measurementSummary: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: spacing.md },
  measurementValue: { color: colors.primaryDark, fontSize: 19, fontWeight: '900' },
  measurementToggle: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, justifyContent: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  measurementToggleText: { color: colors.primary, fontWeight: '800' },
  indicatorList: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: spacing.sm },
  indicatorRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm },
  indicatorName: { color: colors.inkMuted, flexShrink: 1 }, indicatorValue: { color: colors.ink, fontWeight: '800' },
  noData: { color: colors.inkMuted, lineHeight: 20, marginVertical: spacing.lg },
});
