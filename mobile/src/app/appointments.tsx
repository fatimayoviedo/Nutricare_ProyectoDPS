import { Redirect, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radius, spacing } from '@/constants/theme';
import { useAppointments } from '@/context/AppointmentContext';
import { useAuth } from '@/context/AuthContext';
import { usePatients } from '@/context/PatientContext';

const labels = { scheduled: 'Programada', completed: 'Completada', cancelled: 'Cancelada' };
const monthFormat = new Intl.DateTimeFormat('es-SV', { month: 'short' });
const dateFormat = new Intl.DateTimeFormat('es-SV', { dateStyle: 'long' });

export default function AppointmentsScreen() {
  const { user, isReady } = useAuth();
  const { appointments, isReady: appointmentsReady } = useAppointments();
  const { patients } = usePatients();
  const router = useRouter();
  if (!isReady) return <LoadingScreen />;
  if (!user) return <Redirect href="/login" />;
  const clinicAppointments = appointments.filter(item => patients.some(patient => patient.id === item.patientId));
  return <Screen>
    <BrandHeader role={user.role} />
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.title}>Consultas</Text>
      <Text style={styles.subtitle}>Revisa las fechas y el estado de tus citas.</Text>
    </View>
    {user.role === 'nutritionist' && <PrimaryButton label="Programar consulta" onPress={() => router.push('/new-appointment')} />}
    {!clinicAppointments.length && <SurfaceCard style={styles.card}><Text style={styles.subtitle}>{appointmentsReady ? 'Aún no hay consultas registradas.' : 'Cargando consultas…'}</Text></SurfaceCard>}
    {clinicAppointments.map(item => {
      const date = item.date ? new Date(item.date + 'T12:00:00') : null;
      const validDate = date && !Number.isNaN(date.getTime()) ? date : null;
      const status = item.status ?? 'scheduled';
      return <SurfaceCard key={item.id} style={styles.card}>
      <View style={styles.row}>
        {validDate ? <View accessible accessibilityLabel={dateFormat.format(validDate)} style={styles.dateBadge}>
          <Text style={styles.day}>{validDate.getDate()}</Text>
          <Text style={styles.month}>{monthFormat.format(validDate)}</Text>
        </View> : null}
        <View style={styles.info}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.subtitle}>{[item.time, item.mode].filter(Boolean).join(' · ') || 'Hora por confirmar'}</Text>
          <Text style={[styles.status, status === 'completed' && styles.completed, status === 'cancelled' && styles.cancelled]}>{labels[status]}</Text>
        </View>
      </View>
      {item.reason ? <Text style={styles.notes}>{item.reason}</Text> : null}
      {user.role === 'nutritionist' && <PrimaryButton label="Editar consulta" variant="secondary" onPress={() => router.push({ pathname: '/new-appointment', params: { id: item.id } })} />}
      </SurfaceCard>;
    })}
  </Screen>;
}

const styles = StyleSheet.create({
  header: { padding: spacing.lg, backgroundColor: '#E7F5EE', borderRadius: radius.lg, marginBottom: spacing.lg, gap: spacing.xs },
  title: { color: colors.ink, fontSize: 28, fontWeight: '900' },
  subtitle: { color: colors.inkMuted, lineHeight: 20 },
  card: { marginTop: spacing.md, gap: spacing.md, borderLeftWidth: 4, borderLeftColor: colors.primary, backgroundColor: '#F6FAF4' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  dateBadge: { minWidth: 56, borderRadius: radius.sm, backgroundColor: colors.primarySoft, padding: spacing.sm, alignItems: 'center' },
  day: { color: colors.primaryDark, fontSize: 22, fontWeight: '900' },
  month: { color: colors.primaryDark, fontWeight: '700', textTransform: 'capitalize' },
  info: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { color: colors.ink, fontWeight: '800', fontSize: 16 },
  status: { alignSelf: 'flex-start', backgroundColor: colors.primarySoft, color: colors.primaryDark, borderRadius: radius.sm, overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, fontWeight: '800' },
  completed: { backgroundColor: '#EDF2D9', color: '#445521' },
  cancelled: { backgroundColor: '#F8E8E5', color: '#8A3F37' },
  notes: { color: colors.inkMuted, lineHeight: 20, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
});
