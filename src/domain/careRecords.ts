export type RecordKind = 'patients' | 'measurements' | 'consultations' | 'plans' | 'photos' | 'habits';

export interface CloudRecord {
  id: string;
  kind: RecordKind;
  ownerId: string;
  patientId: string;
  patientEmail: string;
  authorId: string;
  payload: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  feedback: string;
  approved: boolean;
}

export function countCompletedMealDays(
  habits: ReadonlyArray<{ date: string; mealCount: number; completed?: readonly string[] }>,
  now = new Date(),
): number {
  const recentDays = new Set<string>();
  for (let offset = 0; offset < 7; offset++) {
    const day = new Date(now);
    day.setDate(day.getDate() - offset);
    const month = String(day.getMonth() + 1).padStart(2, '0');
    const date = String(day.getDate()).padStart(2, '0');
    recentDays.add(`${day.getFullYear()}-${month}-${date}`);
  }
  const completedDays = new Set(habits
    .filter((habit) => recentDays.has(habit.date) && habit.mealCount > 0 && new Set(habit.completed).size >= habit.mealCount)
    .map((habit) => habit.date));
  return completedDays.size;
}

export function isPersistentMealImage(value: unknown): value is string {
  return typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(value);
}

export function normalizeCarePayload(kind: RecordKind, payload: Record<string, unknown>): Record<string, unknown> {
  if (kind === 'patients') {
    const { birthDate, goal, ...fields } = payload;
    return {
      ...fields,
      ...((fields.dateOfBirth ?? birthDate) !== undefined && { dateOfBirth: fields.dateOfBirth ?? birthDate }),
      ...((fields.objective ?? goal) !== undefined && { objective: fields.objective ?? goal }),
    };
  }
  if (kind === 'consultations') {
    const { time, name, reason, ...fields } = payload;
    const date = fields.date;
    return {
      ...fields,
      date: typeof date === 'string' && date.length === 10 && typeof time === 'string' ? `${date}T${time}` : date,
      patientName: fields.patientName ?? name,
      notes: fields.notes ?? reason,
    };
  }
  if (kind === 'photos') {
    const { uri, ...fields } = payload;
    return { ...fields, image: fields.image ?? (isPersistentMealImage(uri) ? uri : undefined) };
  }
  return payload;
}

export function decodeCareRecord<T>(record: CloudRecord): T {
  return {
    ...normalizeCarePayload(record.kind, JSON.parse(record.payload)),
    id: record.id,
    createdAt: record.createdAt,
    ...(record.kind === 'patients' ? { email: record.patientEmail } : { patientId: record.patientId }),
  } as T;
}

export function updateCarePayload(record: CloudRecord, changes: Record<string, unknown>) {
  const previous = decodeCareRecord<Record<string, unknown>>(record);
  if (record.kind === 'patients' && changes.email !== undefined && changes.email !== record.patientEmail) {
    throw new Error('El correo vincula el expediente con la cuenta del paciente. Crea otro expediente para usar un correo distinto.');
  }
  if (changes.patientId !== undefined && changes.patientId !== record.patientId) {
    throw new Error('Crea un nuevo registro para asignarlo a otro expediente.');
  }
  if (record.kind === 'plans' && changes.planMonth !== undefined && changes.planMonth !== previous.planMonth) {
    throw new Error('Crea un nuevo plan para cambiar el mes.');
  }
  return {
    ...previous,
    ...normalizeCarePayload(record.kind, { ...previous, ...changes }),
    id: record.id,
    createdAt: record.createdAt,
    ...(record.kind === 'patients' ? { email: record.patientEmail } : { patientId: record.patientId }),
  };
}
