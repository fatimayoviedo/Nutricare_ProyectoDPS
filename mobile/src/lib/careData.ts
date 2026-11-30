import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { cloudReady, decode, watchMobileRecords, type MobileRecordKind } from '@/lib/cloudRecords';
import type { NutritionPlan } from '../../../src/types/plan';

export { countCompletedMealDays } from '../../../src/domain/careRecords';

export type MobilePlan = NutritionPlan;
export type DailyHabit = { date: string; planId: string; completed: string[]; mealCount: number; water?: number };

export function localDateKey(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function planMonthLabel(month: string) {
  return new Intl.DateTimeFormat('es-SV', { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T12:00:00`));
}

export function useCareRecords<T>(kind: MobileRecordKind, receiveShared = true) {
  const { user } = useAuth();
  const scope = user ? `${user.id}:${user.emailVerified}` : '';
  const [data, setData] = useState<{ scope: string; records: T[]; error?: string }>({ scope: '', records: [] });
  useEffect(() => {
    if (!user || !cloudReady()) return;
    return watchMobileRecords(kind, receiveShared && user.role === 'patient',
      (records) => {
        try { setData({ scope, records: records.map(decode<T>) }); }
        catch { setData({ scope, records: [], error: 'Hay registros que no se pudieron leer.' }); }
      },
      () => setData({ scope, records: [], error: 'No se pudieron consultar los registros de Firestore.' }));
  }, [kind, receiveShared, scope, user]);
  return data.scope === scope ? { ...data, isReady: true } : { records: [] as T[], error: undefined, isReady: !user || !cloudReady() };
}

export function activePlanFor(plans: MobilePlan[], date = localDateKey()) {
  return plans.find((plan) => plan.active && plan.planMonth === date.slice(0, 7));
}
