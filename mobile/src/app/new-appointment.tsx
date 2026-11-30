import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandHeader } from '@/components/ui/BrandHeader';
import { BirthDatePicker } from '@/components/ui/BirthDatePicker';
import { FormField } from '@/components/ui/FormField';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Screen } from '@/components/ui/Screen';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, spacing } from '@/constants/theme';
import { usePatients } from '@/context/PatientContext';
import { useAppointments, type Appointment } from '@/context/AppointmentContext';
import { useAuth } from '@/context/AuthContext';
import { localDateKey } from '@/lib/careData';

const statuses = [
  { value: 'scheduled', label: 'Programada' },
  { value: 'completed', label: 'Completada' },
  { value: 'cancelled', label: 'Cancelada' },
] as const;

export default function NewAppointmentScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, isReady } = useAuth();
  const { appointments, isReady: agendaReady } = useAppointments();
  if (!isReady || (id && !agendaReady)) return <LoadingScreen />;
  if (user?.role !== 'nutritionist') return <Redirect href="/" />;
  const appointment = id ? appointments.find(item => item.id === id) : undefined;
  if (id && !appointment) return <Redirect href="/appointments" />;
  return <AppointmentEditor key={id ?? 'new'} appointment={appointment} />;
}

function AppointmentEditor({ appointment }: { appointment?: Appointment }) {
  const router = useRouter();
  const { patients } = usePatients();
  const { addAppointment } = useAppointments();
  const [patientId, setPatientId] = useState(appointment?.patientId ?? '');
  const [date, setDate] = useState(appointment?.date ?? localDateKey());
  const [time, setTime] = useState(appointment?.time ?? '10:30');
  const [reason, setReason] = useState(appointment?.notes ?? '');
  const [type, setType] = useState(appointment?.type ?? 'Control nutricional');
  const [mode, setMode] = useState<NonNullable<Appointment['mode']>>(appointment?.mode ?? 'Presencial');
  const [status, setStatus] = useState<NonNullable<Appointment['status']>>(appointment?.status ?? 'scheduled');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    const patient = patients.find(item => item.id === patientId);
    if (!patient || !date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || type.trim().length < 3) {
      setError('Selecciona el paciente y la fecha. Completa el tipo de consulta y una hora válida, por ejemplo 15:30.');
      return;
    }
    setSaving(true); setError('');
    try {
      await addAppointment({ patientId, name: patient.name, date, time, reason: reason.trim(), type: type.trim(), mode, status }, appointment?.id);
      router.replace('/appointments');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la consulta.');
    } finally { setSaving(false); }
  }

  return <Screen><BrandHeader role="nutritionist" />
    <PrimaryButton label="Volver a la agenda" variant="secondary" onPress={() => router.replace('/appointments')} />
    <Text style={styles.title}>{appointment ? 'Editar consulta' : 'Nueva consulta'}</Text>
    <SurfaceCard style={styles.form}>
      <Text style={styles.label}>Paciente</Text>
      {appointment ? <Text style={styles.label}>{appointment.name}</Text>
        : patients.map(patient => <PrimaryButton key={patient.id} label={patient.name} variant={patientId === patient.id ? 'lime' : 'secondary'} onPress={() => setPatientId(patient.id)} />)}
      <BirthDatePicker label="Fecha de la consulta" value={date} onChange={setDate} fallbackYear={new Date().getFullYear()} />
      <FormField label="Hora (HH:MM)" value={time} onChangeText={setTime} placeholder="15:30" />
      <FormField label="Tipo de consulta" value={type} onChangeText={setType} />
      <FormField label="Notas de la consulta" value={reason} onChangeText={setReason} multiline />
      <Text style={styles.label}>Modalidad</Text>
      <View style={styles.form}>{(['Presencial', 'Videollamada'] as const).map(option => <PrimaryButton key={option} label={option} variant={mode === option ? 'lime' : 'secondary'} onPress={() => setMode(option)} />)}</View>
      {appointment && <><Text style={styles.label}>Estado</Text>
        <View style={styles.form}>{statuses.map(option => <PrimaryButton key={option.value} label={option.label} variant={status === option.value ? 'lime' : 'secondary'} onPress={() => setStatus(option.value)} />)}</View></>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <PrimaryButton label="Guardar consulta" onPress={() => void save()} loading={saving} />
    </SurfaceCard>
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 29, fontWeight: '900', marginVertical: spacing.lg },
  form: { gap: spacing.md },
  label: { color: colors.ink, fontWeight: '800' },
  error: { color: colors.danger },
});
