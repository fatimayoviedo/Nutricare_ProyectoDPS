import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { FormField } from '@/components/ui/FormField';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePatients } from '@/context/PatientContext';
import { localDateKey, useCareRecords, type MobilePlan } from '@/lib/careData';
import { saveMobileRecord } from '@/lib/cloudRecords';
import type { MealItem } from '../../../src/types/plan';

function emptyMeal(): MealItem {
  return { id: `meal-${Date.now()}`, title: '', time: '08:00', description: '', portion: '' };
}

export default function EditPlanScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, isReady } = useAuth();
  const { records, isReady: plansReady } = useCareRecords<MobilePlan>('plans', false);
  if (!isReady || (id && !plansReady)) return <LoadingScreen />;
  if (user?.role !== 'nutritionist') return <Redirect href="/" />;
  const plan = records.find(item => item.id === id);
  if (id && !plan) return <Redirect href="/plan" />;
  return <PlanEditor key={id ?? 'new'} plan={plan} />;
}

function PlanEditor({ plan }: { plan?: MobilePlan }) {
  const router = useRouter();
  const { patients } = usePatients();
  const [patientId, setPatientId] = useState(plan?.patientId ?? '');
  const [month, setMonth] = useState(plan?.planMonth ?? localDateKey().slice(0, 7));
  const [title, setTitle] = useState(plan?.title ?? '');
  const [objective, setObjective] = useState(plan?.objective ?? '');
  const [active, setActive] = useState(plan?.active ?? true);
  const [meals, setMeals] = useState(() => plan?.meals ?? [emptyMeal()]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function changeMeal(id: string, field: keyof Pick<MealItem, 'title' | 'time' | 'description' | 'portion'>, value: string) {
    setMeals(previous => previous.map(meal => meal.id === id ? { ...meal, [field]: value } : meal));
  }

  async function save() {
    if (!patients.some(patient => patient.id === patientId) || title.trim().length < 3 || objective.trim().length < 3 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      setError('Selecciona un paciente y completa el mes, nombre y objetivo del plan.');
      return;
    }
    if (!meals.length || meals.some(meal => !meal.title.trim() || !meal.description.trim() || !meal.portion.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(meal.time))) {
      setError('Completa los campos de cada comida. Escribe la hora en formato de 24 horas.');
      return;
    }
    setSaving(true); setError('');
    try {
      await saveMobileRecord('plans', {
        patientId, planMonth: month, title: title.trim(), objective: objective.trim(), active,
        meals: meals.map(meal => ({ ...meal, title: meal.title.trim(), description: meal.description.trim(), portion: meal.portion.trim() })),
        ...(!plan && { createdAt: new Date().toISOString() }),
      }, plan?.id);
      router.replace('/plan');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el plan.');
    } finally { setSaving(false); }
  }

  return <Screen>
    <BrandHeader role="nutritionist" />
    <PrimaryButton label="Volver a planes" variant="secondary" onPress={() => router.replace('/plan')} />
    <Text style={styles.title}>{plan ? 'Editar plan nutricional' : 'Asignar plan nutricional'}</Text>
    <View style={styles.fields}>
      <Text style={styles.label}>Paciente</Text>
      {plan ? <Text style={styles.label}>{patients.find(patient => patient.id === patientId)?.name ?? 'Paciente'}</Text>
        : patients.map(patient => <PrimaryButton key={patient.id} label={patient.name} variant={patientId === patient.id ? 'lime' : 'secondary'} onPress={() => setPatientId(patient.id)} />)}
      <FormField label="Mes asignado (AAAA-MM)" value={month} onChangeText={setMonth} editable={!plan} />
      <FormField label="Nombre del plan" value={title} onChangeText={setTitle} />
      <FormField label="Objetivo del plan" value={objective} onChangeText={setObjective} />
      <View style={styles.row}><Text style={styles.label}>Plan activo</Text><Switch accessibilityLabel="Plan activo" value={active} onValueChange={setActive} /></View>
      {meals.map((meal, index) => <SurfaceCard key={meal.id} style={styles.fields}>
        <Text style={styles.label}>Comida {index + 1}</Text>
        <FormField label="Nombre de la comida" value={meal.title} onChangeText={value => changeMeal(meal.id, 'title', value)} />
        <FormField label="Hora (HH:MM)" value={meal.time} onChangeText={value => changeMeal(meal.id, 'time', value)} />
        <FormField label="Descripción" value={meal.description} onChangeText={value => changeMeal(meal.id, 'description', value)} />
        <FormField label="Porción" value={meal.portion} onChangeText={value => changeMeal(meal.id, 'portion', value)} />
        <PrimaryButton label="Quitar comida" variant="secondary" onPress={() => setMeals(previous => previous.filter(item => item.id !== meal.id))} />
      </SurfaceCard>)}
      <PrimaryButton label="Agregar comida" variant="secondary" onPress={() => setMeals(previous => [...previous, emptyMeal()])} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <PrimaryButton label="Guardar plan" loading={saving} onPress={() => void save()} />
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 29, fontWeight: '900', marginVertical: spacing.lg },
  fields: { gap: spacing.md },
  label: { color: colors.ink, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  error: { color: colors.danger },
});
