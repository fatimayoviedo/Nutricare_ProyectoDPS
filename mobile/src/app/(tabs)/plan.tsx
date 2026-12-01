import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { BrandHeader } from '@/components/ui/BrandHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radius, spacing } from '@/constants/theme';
import { activePlanFor, localDateKey, planMonthLabel, useCareRecords, type MobilePlan } from '@/lib/careData';
import { useAuth } from '@/context/AuthContext';
import { usePatients } from '@/context/PatientContext';
import { usePhotos } from '@/context/PhotoContext';


function PatientPlan() {
  const router = useRouter();
  const { records: plans, error } = useCareRecords<MobilePlan>('plans');
  const { photos } = usePhotos();
  const { patients } = usePatients();
  const today = localDateKey();
  const plan = activePlanFor(plans.filter((item) => patients.some((patient) => patient.id === item.patientId)), today);
  if (!plan) return <>
    <Text style={styles.intro}>{error ?? 'Aún no tienes un plan activo para este mes.'}</Text>
    <PrimaryButton label="Ver fotografías guardadas" variant="secondary" onPress={() => router.push('/saved-photos')} />
  </>;
  const meals = plan.meals ?? [];
  const completed = meals.filter((meal) => photos.some((p) => localDateKey(new Date(p.createdAt)) === today && p.mealId === meal.id)).length;
  return <>
    <View style={styles.titleBlock}>
      <Text accessibilityRole="header" style={styles.title}>Mi plan nutricional</Text>
      <View style={styles.monthBadge}>
        <Text style={styles.monthLabel}>{planMonthLabel(plan.planMonth)}</Text>
      </View>
    </View>
    <View style={styles.summary}>
      <Text style={styles.summaryTitle}>{plan.title}</Text>
      <Text style={styles.summaryText}>{completed} de {meals.length} comidas con fotografía hoy</Text>
    </View>
    <PrimaryButton label="Ver plan mensual e indicaciones" variant="secondary" style={styles.monthlyButton} onPress={() => router.push('/monthly-plan')} />
    <Text style={styles.dailyTitle} accessibilityRole="header">Menú de hoy</Text>
    <View style={styles.list}>{meals.map((meal) => <SurfaceCard key={meal.id} style={styles.mealCard}>
      <View style={styles.mealHeader}>
        <Text style={[styles.mealTitle, styles.mealHeading]}>{meal.title}</Text>
        {meal.time ? <Text style={styles.mealTime}>{meal.time}</Text> : null}
      </View>
      <Text style={styles.detail}>{meal.description}</Text>
      <Text style={styles.portion}>{meal.portion}{meal.calories ? ' · ' + meal.calories + ' kcal' : ''}</Text>
      <PrimaryButton label="Agregar foto" variant="secondary" style={styles.cardButton} onPress={() => router.push({
        pathname: '/upload-photo', params: { mealId: meal.id, mealTitle: meal.title, patientId: plan.patientId },
      })} />
    </SurfaceCard>)}</View>
    <PrimaryButton label="Ver fotografías guardadas" variant="secondary" onPress={() => router.push('/saved-photos')} />
  </>;
}

function NutritionistPlans() {
  const router = useRouter();
  const { patients } = usePatients();
  const { records: plans, error } = useCareRecords<MobilePlan>('plans', false);
  const patientNames = new Map(patients.map((patient) => [patient.id, patient.name]));
  const currentMonth = localDateKey().slice(0, 7);
  const assigned = plans.filter((plan) => patientNames.has(plan.patientId));
  const active = assigned.filter((plan) => plan.active && plan.planMonth === currentMonth).length;
  return <>
    <Text style={styles.title}>Planes de pacientes</Text>
    <PrimaryButton label="Asignar plan" style={styles.cardButton} onPress={() => router.push('/edit-plan')} />
    <Text style={styles.intro}>{active} activos este mes de {assigned.length} registrados.</Text>
    {error || !assigned.length ? <Text style={styles.intro}>{error ?? 'Aún no hay planes asignados.'}</Text> : null}
    <View style={styles.list}>{assigned.map((plan) => <SurfaceCard key={plan.id} style={styles.mealCard}>
      <Text style={styles.mealTitle}>{patientNames.get(plan.patientId)}</Text>
      <Text style={styles.planName}>{plan.title}</Text>
      <Text style={styles.detail}>{planMonthLabel(plan.planMonth)} · {plan.active ? 'Activo' : 'Inactivo'}</Text>
      <PrimaryButton label="Editar plan" variant="secondary" style={styles.cardButton} onPress={() => router.push({ pathname: '/edit-plan', params: { id: plan.id } })} />
    </SurfaceCard>)}</View>
  </>;
}

export default function PlanScreen() {
  const { user } = useAuth(); if (!user) return null;
  return <Screen><BrandHeader role={user.role} />{user.role === 'patient' ? <PatientPlan /> : <NutritionistPlans />}</Screen>;
}


const styles = StyleSheet.create({
  // ENCABEZADO DEL PLAN
  titleBlock: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: spacing.sm,
    width: '100%',
  },

  title: {
    color: colors.ink,
    fontSize: 27,
    lineHeight: 35,
    fontWeight: '900',
    letterSpacing: -0.8,
    flexShrink: 1,
  },

  monthBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  monthLabel: {
    color: colors.primary,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '800',
    textTransform: 'capitalize',
    flexShrink: 1,
  },

  // TARJETA VERDE: RESUMEN DEL PLAN
  summary: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.lg,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: spacing.sm,
    width: '100%',
  },

  summaryTitle: {
    color: colors.surface,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '900',
    flexShrink: 1,
  },

  summaryText: {
    color: '#D9F3EA',
    fontSize: 13,
    lineHeight: 20,
    flexShrink: 1,
  },

  // PROGRESO
  progressTrack: {
    flex: 1,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryDark,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: colors.lime,
  },

  percent: {
    color: colors.surface,
    fontWeight: '900',
  },

  // LISTADO DE COMIDAS
  list: {
    gap: spacing.md,
    marginVertical: spacing.lg,
  },

  mealHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },

  mealDot: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
  },

  mealHeading: {
    flexGrow: 1,
    flexShrink: 1,
  },

  mealCard: {
    backgroundColor: '#F6FAF4',
    borderColor: '#D9E8DB',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },

  mealTime: {
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '800',
  },

  mealTitle: {
    color: colors.ink,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '900',
    flexShrink: 1,
  },

  time: {
    color: colors.inkMuted,
    fontSize: 12,
    marginTop: 3,
  },

  detail: {
    color: colors.ink,
    marginTop: spacing.md,
    lineHeight: 20,
  },

  portion: {
    color: colors.inkMuted,
    marginTop: spacing.xs,
    fontSize: 12,
    lineHeight: 18,
  },

  done: {
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '800',
  },

  // FOTOGRAFÍAS
  addPhoto: {
    color: colors.surface,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '800',
  },

  photoActions: {
    gap: spacing.md,
  },

  privacy: {
    textAlign: 'center',
    color: colors.inkMuted,
    fontSize: 12,
    marginTop: spacing.md,
  },

  intro: {
    color: colors.inkMuted,
    lineHeight: 21,
    marginTop: spacing.sm,
  },

  // BOTÓN: VER PLAN MENSUAL
  monthlyButton: {
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },

  // BOTÓN: AGREGAR FOTO
  cardButton: {
    marginTop: spacing.lg,
  },

  // TÍTULO: MENÚ DE HOY
  dailyTitle: {
    color: colors.ink,
    fontSize: 19,
    lineHeight: 27,
    fontWeight: '900',
    marginTop: spacing.md,
  },

  // TARJETAS DE RESUMEN
  planSummaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },

  planSummaryCard: {
    flex: 1,
    minHeight: 132,
    justifyContent: 'center',
    gap: spacing.xs,
  },

  summaryHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  activeIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  renewIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: '#FFF4D9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  statLabel: {
    color: colors.inkMuted,
    fontSize: 13,
    flex: 1,
  },

  statValue: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: '900',
    marginTop: spacing.xs,
  },

  statHint: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },

  renewHint: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '800',
  },

  // PLANES DEL NUTRICIONISTA
  professionalPlanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },

  planAvatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    color: colors.primaryDark,
    fontWeight: '900',
  },

  patientInfo: {
    flex: 1,
  },

  planName: {
    color: colors.inkMuted,
    fontSize: 12,
    marginTop: 3,
  },

  activePlan: {
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '800',
  },

  renewPlan: {
    color: '#8A5A00',
    backgroundColor: '#FFF2D7',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '800',
  },
});
