import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { initialPatients } from '@/data/demo';
import type { NewPatientPayload, PatientRecord } from '@/types/patient';
import { archiveMobileRecord, decode, watchMobileRecords, saveMobileRecord, cloudReady } from '@/lib/cloudRecords';
import { firebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';

const PATIENTS_KEY = 'nutricare.mobile.patients';

interface PatientContextValue {
  patients: PatientRecord[];
  isReady: boolean;
  addPatient: (payload: NewPatientPayload, id?: string) => Promise<void>;
  archivePatient: (id: string) => Promise<void>;
  setPatientHeight: (patientId: string, heightCm: number) => Promise<void>;
}

const PatientContext = createContext<PatientContextValue | undefined>(undefined);

export function PatientProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [patients, setPatients] = useState<PatientRecord[]>(firebaseConfigured ? [] : initialPatients);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (firebaseConfigured) {
      setPatients([]);
      setIsReady(!user);
      if (!user || !cloudReady()) return;
      return watchMobileRecords('patients', user.role === 'patient',
        (records) => {
          const entries = records.map((record) => {
            const patient = decode<PatientRecord & { dateOfBirth?: string; objective?: string }>(record);
            return { ...patient, birthDate: patient.dateOfBirth ?? patient.birthDate, goal: patient.objective ?? patient.goal };
          });
          setPatients(entries);
          setIsReady(true);
        },
        () => { setPatients([]); setIsReady(true); });
    }
    AsyncStorage.getItem(PATIENTS_KEY)
      .then((raw) => {
        if (!raw) { setPatients(initialPatients); return; }
        const stored = JSON.parse(raw) as PatientRecord[];
        setPatients(stored.map((patient) => ({
          ...patient,
          heightCm: patient.heightCm ?? initialPatients.find((item) => item.email === patient.email)?.heightCm,
        })));
      })
      .catch(() => setPatients(initialPatients))
      .finally(() => setIsReady(true));
  }, [user]);

  const addPatient = useCallback(async (payload: NewPatientPayload, id?: string) => {
    if (firebaseConfigured) {
      const email = payload.email.trim().toLowerCase();
      if (patients.some((patient) => patient.id !== id && patient.email.toLowerCase() === email)) throw new Error('Ya existe un expediente para ese correo.');
      const { birthDate, goal, ...entry } = payload;
      await saveMobileRecord('patients', { ...entry, email, dateOfBirth: birthDate, objective: goal, ...(id ? {} : { status: 'active' }) }, id);
      return;
    }
    if (patients.some((patient) => patient.id !== id && patient.email.toLowerCase() === payload.email.toLowerCase())) {
      throw new Error('Ya existe un paciente con este correo electrónico.');
    }
    const next = id
      ? patients.map(patient => patient.id === id ? { ...patient, ...payload, email: patient.email } : patient)
      : [...patients, { ...payload, email: payload.email.trim().toLowerCase(), id: `patient-${Date.now()}`, status: 'Nuevo expediente' }];
    await AsyncStorage.setItem(PATIENTS_KEY, JSON.stringify(next));
    setPatients(next);
  }, [patients]);

  const archivePatient = useCallback(async (id: string) => {
    if (firebaseConfigured) { await archiveMobileRecord(id, 'patients'); return; }
    const next = patients.filter(patient => patient.id !== id);
    await AsyncStorage.setItem(PATIENTS_KEY, JSON.stringify(next));
    setPatients(next);
  }, [patients]);

  const setPatientHeight = useCallback(async (patientId: string, heightCm: number) => {
    if (firebaseConfigured) { await saveMobileRecord('patients', { heightCm }, patientId); return; }
    const next = patients.map((patient) => patient.id === patientId ? { ...patient, heightCm } : patient);
    await AsyncStorage.setItem(PATIENTS_KEY, JSON.stringify(next));
    setPatients(next);
  }, [patients]);

  const value = useMemo(() => ({ patients, isReady, addPatient, archivePatient, setPatientHeight }), [addPatient, archivePatient, isReady, patients, setPatientHeight]);
  return <PatientContext.Provider value={value}>{children}</PatientContext.Provider>;
}

export function usePatients() {
  const context = useContext(PatientContext);
  if (!context) throw new Error('usePatients debe utilizarse dentro de PatientProvider.');
  return context;
}
