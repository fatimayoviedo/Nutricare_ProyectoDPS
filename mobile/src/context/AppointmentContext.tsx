import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useCareRecords } from '@/lib/careData';
import { saveMobileRecord } from '@/lib/cloudRecords';
import { useAuth } from '@/context/AuthContext';
import type { Consultation } from '../../../src/types/consultation';

export interface Appointment {
  id: string;
  patientId?: string;
  time: string;
  name: string;
  reason?: string;
  notes?: string;
  date?: string;
  status?: Consultation['status'];
  mode?: Consultation['mode'];
  type?: string;
}

const AppointmentContext = createContext<{
  appointments: Appointment[];
  addAppointment: (input: Omit<Appointment, 'id'>, id?: string) => Promise<void>;
  isReady: boolean;
} | undefined>(undefined);

export function AppointmentProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { records, isReady } = useCareRecords<Consultation & Partial<Appointment>>('consultations');
  const appointments = records.filter((record) => typeof record.date === 'string' && record.date.length >= 10).map((record) => ({
    id: record.id,
    patientId: record.patientId,
    name: record.patientName || record.name || 'Paciente',
    date: record.date.slice(0, 10),
    time: record.date.includes('T') ? record.date.slice(11, 16) : record.time ?? '',
    reason: record.notes || record.type || record.reason,
    notes: record.notes ?? record.reason,
    status: record.status ?? 'scheduled',
    mode: record.mode,
    type: record.type,
  })).sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));

  const addAppointment = useCallback(async (input: Omit<Appointment, 'id'>, id?: string) => {
    if (!user || user.role !== 'nutritionist' || !input.patientId || !input.date) throw new Error('Selecciona un expediente y una fecha.');
    await saveMobileRecord('consultations', {
      patientId: input.patientId, patientName: input.name, nutritionistId: user.id,
      date: `${input.date}T${input.time}`, notes: input.reason ?? '',
      type: input.type || 'Control nutricional', mode: input.mode ?? 'Presencial', status: input.status ?? 'scheduled',
    }, id);
  }, [user]);
  return <AppointmentContext.Provider value={{ appointments, addAppointment, isReady }}>{children}</AppointmentContext.Provider>;
}

export function useAppointments() {
  const value = useContext(AppointmentContext);
  if (!value) throw new Error('useAppointments debe utilizarse dentro de AppointmentProvider.');
  return value;
}
