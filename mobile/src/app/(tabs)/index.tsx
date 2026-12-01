import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandHeader } from '@/components/ui/BrandHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radius, spacing } from '@/constants/theme';
import { activePlanFor, countCompletedMealDays, localDateKey, useCareRecords, type DailyHabit, type MobilePlan } from '@/lib/careData';
import { saveMobileRecord } from '@/lib/cloudRecords';
import { usePatients } from '@/context/PatientContext';
import { useMeasurements } from '@/context/MeasurementContext';
import { useAuth } from '@/context/AuthContext';
import { useAppointments } from '@/context/AppointmentContext';
import { usePhotos } from '@/context/PhotoContext';

const mealColors = [colors.warning, colors.blue, '#0FAA91', '#9870ED', '#F87168'];

function PatientHome() {
  const router = useRouter();
  const { user, refreshVerification, resendVerification } = useAuth();
  const { appointments } = useAppointments();
  const { patients } = usePatients();
  const { measurements } = useMeasurements();
  const { records: plans, error: plansError } = useCareRecords<MobilePlan>('plans');
  const { records: habits } = useCareRecords<DailyHabit>('habits', false);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const today = localDateKey();
  const linked = new Set(patients.map((patient) => patient.id));
  const plan = activePlanFor(plans.filter((item) => linked.has(item.patientId)), today);
  const meals = plan?.meals ?? [];
  const completed = habits.find((habit) => habit.date === today && habit.planId === plan?.id)?.completed ?? [];
  const start = new Date();
  const upcoming = appointments.find((item) => item.date && item.patientId && linked.has(item.patientId)
    && item.status === 'scheduled' && new Date(item.date + 'T' + item.time) >= start);
  const weights = measurements.filter((item) => linked.has(item.patientId))
    .sort((a, b) => b.date.localeCompare(a.date));
  const change = weights.length > 1 && weights[0].patientId === weights[1].patientId ? weights[0].weightKg - weights[1].weightKg : null;
  const days = countCompletedMealDays(habits);

  async function toggleMeal(id: string) {
    if (!plan || saving) return;
    const next = completed.includes(id) ? completed.filter((item) => item !== id) : [...completed, id];
    setSaving(true);
    setNotice('');
    try { await saveMobileRecord('habits', { date: today, planId: plan.id, completed: next, mealCount: meals.length }); }
    catch { setNotice('No se pudo guardar la comida. Inténtalo nuevamente.'); }
    finally { setSaving(false); }
  }

  return <>
    <Text style={styles.title}>¡Hola, {user?.name.split(' ')[0] || 'paciente'}!</Text>
    {user?.emailVerified === false ? <SurfaceCard style={styles.verificationCard}>
      <Text style={styles.cardTitle}>Verifica tu correo</Text>
      <Text style={styles.heroTextDark}>Abre el enlace enviado a {user.email} para acceder al expediente.</Text>
      <PrimaryButton label="Ya verifiqué mi correo" onPress={() => void refreshVerification().then((ok) => setNotice(ok ? 'Correo verificado.' : 'El correo aún no se ha verificado.')).catch(() => setNotice('No se pudo comprobar el correo.'))} />
      <PrimaryButton label="Reenviar correo" variant="secondary" onPress={() => void resendVerification().then(() => setNotice('Firebase aceptó el envío.')).catch(() => setNotice('No se pudo enviar el correo.'))} />
    </SurfaceCard> : null}
    <View style={styles.hero}>
      <Text style={styles.heroTitle}>{days} de 7 días siguiendo tu plan</Text>
      <Text style={styles.heroText}>Marca las comidas de hoy para actualizar tu meta semanal.</Text>
      <View style={styles.goalPill}><Text style={styles.goalText}>Meta semanal {Math.round(days / 7 * 100)}%</Text></View>
    </View>
    <View style={styles.statRow}>
      <SurfaceCard style={styles.statCard}><Text style={styles.statLabel}>Peso actual</Text><Text style={styles.statValue}>{weights.length ? weights[0].weightKg + ' kg' : '—'}</Text>{change !== null ? <Text style={styles.positive}>{change > 0 ? '+' : ''}{change.toFixed(1)} kg</Text> : null}</SurfaceCard>
      <SurfaceCard style={styles.statCard}><Text style={styles.statLabel}>Próxima cita</Text><Text style={styles.statValue}>{upcoming?.date ? new Date(upcoming.date + 'T12:00:00').toLocaleDateString('es-SV', { day: 'numeric', month: 'short' }) : '—'}</Text>{upcoming ? <Text style={styles.appointment}>{upcoming.time}</Text> : null}</SurfaceCard>
    </View>
    <PrimaryButton label="Ver consultas" variant="secondary" style={styles.consultationsButton} onPress={() => router.push('/appointments')} />
    <SurfaceCard style={styles.planCard}>
      <Text style={styles.cardTitle}>Plan de hoy</Text>
      {!meals.length ? <Text style={styles.checkHelp}>{plansError ?? 'Aún no tienes un menú asignado para este mes.'}</Text> : null}
      {meals.map((meal, index) => {
        const checked = completed.includes(meal.id);
        return <Pressable key={meal.id} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: saving }} disabled={saving}
          onPress={() => void toggleMeal(meal.id)} style={styles.mealRow}>
          <View style={[styles.mealDot, { backgroundColor: checked ? colors.primary : mealColors[index % mealColors.length] }]}>{checked ? <Text style={styles.check}>✓</Text> : null}</View>
          <View style={styles.mealCopy}>
            <Text style={styles.mealTitle}>{meal.title}</Text>
            <Text style={styles.mealDetail}>{meal.description}</Text>
          </View>
        </Pressable>;
      })}
      {notice ? <Text accessibilityLiveRegion="polite" style={styles.checkHelp}>{notice}</Text> : null}
      <PrimaryButton label="Abrir plan completo" onPress={() => router.push('/plan')} variant="lime" />
    </SurfaceCard>
  </>;
}

function NutritionistHome() {
  const router = useRouter();
  const { appointments } = useAppointments();
  const { photos } = usePhotos();
  const { patients } = usePatients();
  const { records: plans } = useCareRecords<MobilePlan>('plans', false);
  const activePatients = new Set(patients.map(patient => patient.id));
  const activeAppointments = appointments.filter((appointment) => !!appointment.patientId && activePatients.has(appointment.patientId) && appointment.status === 'scheduled');
  const pendingPhotos = photos.filter((photo) => !photo.approved).length;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayAppointments = activeAppointments.filter((item) => item.date === today);
  const formatDate = (date?: string) => date ? new Date(`${date}T12:00:00`).toLocaleDateString('es-SV', { day: 'numeric', month: 'short' }) : 'Hoy';
  const formatTime = (time: string) => { const [hour, minute] = time.split(':').map(Number); const period = hour >= 12 ? 'PM' : 'AM'; return `${String(hour % 12 || 12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`; };
  return (
    <>
      <Text style={styles.title}>Resumen de hoy</Text>
      <View style={styles.statRow}>
        <SurfaceCard style={styles.statCard}><View style={styles.statHeading}><View style={styles.statIcon}><SymbolView name={{ios:'calendar',android:'event',web:'event'}} size={18} tintColor={colors.primary}/></View><Text style={styles.statLabel}>Consultas</Text></View><Text style={styles.statValue}>{todayAppointments.length}</Text><Text style={styles.positive}>Próxima {todayAppointments[0]?.time ?? '—'}</Text></SurfaceCard>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir fotografías de pacientes" onPress={() => router.push('/photo-feedback')} style={styles.statPressable}><SurfaceCard style={styles.statCard}><View style={styles.statHeading}><View style={styles.statIcon}><SymbolView name={{ios:'photo.fill',android:'photo_camera',web:'photo_camera'}} size={18} tintColor={colors.primary}/></View><Text style={styles.statLabel}>Fotografías</Text></View><Text style={styles.statValue}>{photos.length}</Text><Text style={styles.appointment}>{pendingPhotos} por revisar</Text></SurfaceCard></Pressable>
      </View>
      <SurfaceCard style={styles.planCard}>
        <View style={styles.sectionRow}><Text style={styles.cardTitle}>Agenda</Text><Pressable onPress={() => router.push('/new-appointment')}><Text style={styles.newLabel}>+ Nueva</Text></Pressable></View>
        <PrimaryButton label="Ver agenda completa" variant="secondary" onPress={() => router.push('/appointments')} />
        {activeAppointments.length ? activeAppointments.map((item) => <View key={item.id} style={styles.agendaRow}><View style={styles.agendaWhen}><Text style={styles.time}>{formatTime(item.time)}</Text><Text style={styles.agendaDate}>{formatDate(item.date)}</Text></View><View style={styles.agendaInfo}><Text style={styles.patientName}>{item.name}</Text>{item.reason ? <Text style={styles.agendaReason}>{item.reason}</Text> : null}</View></View>) : <Text style={styles.emptyAgenda}>No hay consultas programadas.</Text>}
      </SurfaceCard>
      <View style={styles.attentionBox}><Text style={styles.attentionTitle}>Requieren atención</Text><Text style={styles.attentionText}>{plans.filter((plan) => activePatients.has(plan.patientId) && plan.planMonth < today.slice(0, 7) && plan.active).length} planes de meses anteriores · {pendingPhotos} fotos pendientes</Text><PrimaryButton label="Revisar pendientes" variant="secondary" onPress={() => router.push('/pending')} /></View>
    </>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return <Screen><BrandHeader role={user.role} />{user.role === 'patient' ? <PatientHome /> : <NutritionistHome />}</Screen>;
}

const styles = StyleSheet.create({
  verificationCard: { gap: spacing.md, marginBottom: spacing.lg }, heroTextDark: { color: colors.inkMuted, lineHeight: 20 },
  title: { color: colors.ink, fontSize: 31, fontWeight: '900', letterSpacing: -1, marginBottom: spacing.lg },
  hero: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.xl, marginBottom: spacing.lg }, heroTitle: { color: colors.surface, fontSize: 21, fontWeight: '900' },
  heroText: { color: '#D9F3EA', marginTop: spacing.sm }, goalPill: { alignSelf: 'flex-start', backgroundColor: colors.lime, borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 18, marginTop: spacing.lg }, goalText: { color: colors.primaryDark, fontWeight: '900' },
  statRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }, statPressable: { flex: 1 }, statCard: { flex: 1, minHeight: 130 }, statHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, statIcon: { width: 32, height: 32, borderRadius: radius.sm, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, statLabel: { color: colors.inkMuted, fontSize: 13 }, statValue: { color: colors.ink, fontSize: 27, fontWeight: '900', marginTop: spacing.md },
  positive: { color: colors.primary, fontWeight: '800', marginTop: spacing.xs }, appointment: { color: colors.warning, fontWeight: '800', marginTop: spacing.xs },
  consultationsButton: { marginBottom: spacing.lg },
  planCard: { gap: spacing.lg }, cardTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' }, mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  checkHelp: { color: colors.inkMuted, fontSize: 12, marginTop: -spacing.sm }, mealDot: { width: 30, height: 30, borderRadius: radius.pill, borderWidth: 2, borderColor: 'rgba(23,53,46,0.10)', alignItems: 'center', justifyContent: 'center' }, check: { color: colors.surface, fontWeight: '900', fontSize: 17 }, mealCopy: { flex: 1, minWidth: 0, gap: spacing.xs }, mealTitle: { color: colors.ink, fontWeight: '800' }, mealDetail: { color: colors.inkMuted, fontSize: 13, lineHeight: 18 }, completedText: { textDecorationLine: 'line-through', opacity: 0.58 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, newLabel: { color: colors.primary, fontWeight: '800' },
  agendaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, agendaWhen: { width: 92, backgroundColor: colors.primarySoft, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, alignItems: 'center' }, time: { color: colors.primaryDark, fontWeight: '900', fontSize: 12 }, agendaDate: { color: colors.inkMuted, fontSize: 11, marginTop: 3, textTransform: 'capitalize' }, agendaInfo: { flex: 1 }, patientName: { color: colors.ink, fontWeight: '700' }, agendaReason: { color: colors.inkMuted, fontSize: 12, marginTop: 3 },
  emptyAgenda: { color: colors.inkMuted, lineHeight: 20 },
  attentionBox: { backgroundColor: '#FFF7E7', borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md, marginTop: spacing.lg }, attentionTitle: { color: '#8A5A00', fontSize: 18, fontWeight: '900' }, attentionText: { color: '#9D7223' },
});
