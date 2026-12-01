import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandHeader } from '@/components/ui/BrandHeader';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radius, spacing } from '@/constants/theme';
import { activePlanFor, localDateKey, planMonthLabel, useCareRecords, type MobilePlan } from '@/lib/careData';
import { useAuth } from '@/context/AuthContext';
import { usePatients } from '@/context/PatientContext';


const weekdays = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export default function MonthlyPlanScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { records: plans, error } = useCareRecords<MobilePlan>('plans');
  const { patients } = usePatients();
  const today = localDateKey();
  const plan = activePlanFor(plans.filter((item) => patients.some((patient) => patient.id === item.patientId)), today);
  const [day, setDay] = useState(() => new Date().getDate());
  if (!user || user.role !== 'patient') return <Redirect href="/" />;

  const month = plan ? new Date(plan.planMonth + '-01T12:00:00') : null;
  const days = month ? new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() : 0;
  const monthName = plan ? planMonthLabel(plan.planMonth) : '';
  const sections = [
    ['Notas clínicas', plan?.clinicalGuidance?.clinicalNotes],
    ['Recomendaciones', plan?.clinicalGuidance?.recommendations],
    ['Ejercicio', plan?.clinicalGuidance?.exerciseRecommendations],
    ['Suplementos', plan?.clinicalGuidance?.supplements],
    ['Exámenes', plan?.clinicalGuidance?.medicalExams],
  ] as const;

  return <Screen>
    <BrandHeader role={user.role} />
    <Pressable onPress={() => router.replace('/plan')} accessibilityRole="button"><Text style={styles.back}>← Mi plan</Text></Pressable>
    <Text accessibilityRole="header" style={styles.title}>Plan mensual</Text>
    {!plan ? <Text style={styles.subtitle}>{error ?? 'Aún no tienes un plan activo para este mes.'}</Text> : <>
      <Text style={styles.subtitle}>{plan.title}</Text>
      <SurfaceCard style={styles.monthCard}>
        <Text style={styles.cardTitle}>{monthName}</Text>
        <Text style={styles.objective}>{plan.objective}</Text>
        <View style={styles.calendar}>
          {weekdays.map((label, index) => <Text key={index} style={styles.weekday}>{label}</Text>)}
          {Array.from({ length: month?.getDay() ?? 0 }, (_, index) => <View key={'empty-' + index} style={styles.dayCell} />)}
          {Array.from({ length: days }, (_, index) => index + 1).map((number) =>
            <Pressable key={number} accessibilityRole="button" accessibilityLabel={number + ' de ' + monthName}
              accessibilityState={{ selected: day === number }} onPress={() => setDay(number)} style={[styles.dayCell, day === number && styles.selectedDay]}>
              <Text style={[styles.dayText, day === number && styles.selectedDayText]}>{number}</Text>
            </Pressable>)}
        </View>
      </SurfaceCard>
      <Text style={styles.sectionTitle}>Menú del {day} de {monthName}</Text>
      <Text style={styles.menuNote}>Menú asignado para este mes.</Text>
      <View style={styles.list}>{(plan.meals ?? []).map((meal) => <SurfaceCard key={meal.id} style={styles.mealCard}>
        <View style={styles.mealHeading}><Text style={styles.mealTitle}>{meal.title}</Text><Text style={styles.time}>{meal.time}</Text></View>
        <Text style={styles.description}>{meal.description}</Text>
        <Text style={styles.portion}>{meal.portion}{meal.calories ? ' · ' + meal.calories + ' kcal' : ''}</Text>
        {meal.comments ? <Text style={styles.description}>{meal.comments}</Text> : null}
      </SurfaceCard>)}</View>
      {sections.some(([, values]) => values?.length) ? <Text style={styles.sectionTitle}>Indicaciones de tu nutricionista</Text> : null}
      <View style={styles.list}>{sections.map(([title, values]) => values?.length ? <SurfaceCard key={title} style={styles.guidanceCard}>
        <Text style={styles.guidanceTitle}>{title}</Text>
        {values.map((item, index) => <Text key={index} style={styles.guidanceItem}>• {item}</Text>)}
      </SurfaceCard> : null)}</View>
    </>}
  </Screen>;
}

const styles = StyleSheet.create({
  back: { color: colors.primary, fontWeight: '800', marginBottom: spacing.lg }, title: { color: colors.ink, fontSize: 31, fontWeight: '900' }, subtitle: { color: colors.inkMuted, marginTop: spacing.xs },
  monthCard: { marginTop: spacing.lg, gap: spacing.sm, backgroundColor: '#E7F5EE', borderColor: '#CFE6D9' }, cardTitle: { color: colors.ink, fontSize: 19, fontWeight: '900', textTransform: 'capitalize' }, objective: { color: colors.inkMuted, fontSize: 13, lineHeight: 19 },
  calendar: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface }, weekday: { width: '14.285%', textAlign: 'center', color: colors.inkMuted, fontWeight: '800', paddingVertical: spacing.sm },
  dayCell: { width: '14.285%', minHeight: 40, paddingVertical: spacing.xs, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill }, dayText: { color: colors.ink, fontWeight: '700' }, selectedDay: { backgroundColor: colors.primary }, selectedDayText: { color: colors.surface },
  sectionTitle: { color: colors.ink, fontSize: 19, fontWeight: '900', marginTop: spacing.xl }, menuNote: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, marginTop: spacing.sm }, list: { gap: spacing.md, marginTop: spacing.lg },
  mealCard: { backgroundColor: '#F6FAF4', borderColor: '#D9E8DB', borderLeftWidth: 4, borderLeftColor: colors.primary },
  guidanceCard: { backgroundColor: '#F3F7EA', borderColor: '#E0E8D2' },
  mealHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: spacing.sm }, mealTitle: { flexShrink: 1, color: colors.ink, fontSize: 16, fontWeight: '900' }, time: { color: colors.primary, fontWeight: '800', fontSize: 12 }, description: { color: colors.ink, lineHeight: 20, marginTop: spacing.sm }, portion: { color: colors.inkMuted, fontSize: 12, marginTop: spacing.xs },
  guidanceTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', marginBottom: spacing.sm }, guidanceItem: { color: colors.inkMuted, lineHeight: 21, marginTop: spacing.xs },
});
