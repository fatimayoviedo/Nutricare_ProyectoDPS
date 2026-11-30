import { Redirect, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, spacing } from '@/constants/theme';
import { useAppointments } from '@/context/AppointmentContext';
import { useAuth } from '@/context/AuthContext';
import { usePatients } from '@/context/PatientContext';

const labels = { scheduled: 'Programada', completed: 'Completada', cancelled: 'Cancelada' };

export default function AppointmentsScreen() {
  const { user, isReady } = useAuth();
  const { appointments } = useAppointments();
  const { patients } = usePatients();
  const router = useRouter();
  if (!isReady) return <LoadingScreen />;
  if (!user) return <Redirect href="/login" />;
  const clinicAppointments = appointments.filter(item => patients.some(patient => patient.id === item.patientId));
  return <Screen>
    <BrandHeader role={user.role} />
    <Text style={{ color: colors.ink, fontSize: 28, fontWeight: '900', marginBottom: spacing.md }}>Consultas</Text>
    {user.role === 'nutritionist' && <PrimaryButton label="Programar consulta" onPress={() => router.push('/new-appointment')} />}
    {!clinicAppointments.length && <Text style={{ color: colors.inkMuted, marginVertical: spacing.md }}>Aún no hay consultas registradas.</Text>}
    {clinicAppointments.map(item => <SurfaceCard key={item.id} style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <Text style={{ color: colors.ink, fontWeight: '800' }}>{item.name}</Text>
      <Text style={{ color: colors.primaryDark }}>{item.date} · {item.time} · {labels[item.status ?? 'scheduled']}</Text>
      {item.reason ? <Text style={{ color: colors.inkMuted }}>{item.reason}</Text> : null}
      {user.role === 'nutritionist' && <PrimaryButton label="Editar consulta" variant="secondary" onPress={() => router.push({ pathname: '/new-appointment', params: { id: item.id } })} />}
    </SurfaceCard>)}
  </Screen>;
}
