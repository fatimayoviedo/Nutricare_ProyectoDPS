import { collection, doc, getDoc, onSnapshot, query, runTransaction, where, type Unsubscribe } from 'firebase/firestore';
import { firebaseAuth, firestore, firebaseConfigured } from '@/lib/firebase';
import { decodeCareRecord, normalizeCarePayload, updateCarePayload, type CloudRecord, type RecordKind } from '../../../src/domain/careRecords';

export type MobileRecordKind = RecordKind;
export type MobileCloudRecord = CloudRecord;

export function cloudReady() { return Boolean(firebaseConfigured && firebaseAuth?.currentUser && firestore); }
function requireCloud() { if (!cloudReady()) throw new Error('Inicia sesión para acceder a tus datos.'); return { user: firebaseAuth!.currentUser!, db: firestore! }; }
export const decode = decodeCareRecord;

export function watchMobileRecords(
  kind: MobileRecordKind | undefined,
  receiveShared: boolean,
  onRecords: (records: MobileCloudRecord[]) => void,
  onError: (error: Error) => void,
  includeArchived = false,
): Unsubscribe {
  const { user, db } = requireCloud();
  const records = collection(db, 'records');
  const kindFilter = kind ? [where('kind', '==', kind)] : [];
  const queries = [query(records, where('ownerId', '==', user.uid), ...kindFilter)];
  if (receiveShared && user.emailVerified && user.email && kind !== 'habits') {
    queries.push(query(records, where('patientEmail', '==', user.email.toLowerCase()), ...kindFilter));
  }
  const results = new Map<number, MobileCloudRecord[]>();
  const stops = queries.map((source, index) => onSnapshot(source, (snapshot) => {
    results.set(index, snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }) as MobileCloudRecord));
    if (results.size !== queries.length) return;
    const merged = new Map([...results.values()].flat().map((record) => [record.id, record]));
    const dateField = includeArchived ? 'updatedAt' : 'createdAt';
    onRecords([...merged.values()].filter(record => includeArchived || !record.archived).sort((a, b) => b[dateField].localeCompare(a[dateField])));
  }, onError));
  return () => stops.forEach((stop) => stop());
}

export async function saveMobileRecord(kind: MobileRecordKind, data: Record<string, unknown>, id?: string) {
  const { user, db } = requireCloud();
  let parent: MobileCloudRecord | undefined;
  if (kind !== 'patients' && kind !== 'habits') {
    const patientId = String(data.patientId ?? '');
    if (!patientId) throw new Error('Selecciona un expediente del paciente.');
    const parentSnapshot = await getDoc(doc(db, 'records', patientId));
    parent = parentSnapshot.exists() ? { ...parentSnapshot.data(), id: parentSnapshot.id } as MobileCloudRecord : undefined;
    if (!parent || parent.kind !== 'patients' || parent.archived) throw new Error('No se encontró un expediente activo del paciente.');
  }
  const records = collection(db, 'records');
  const recordId = id ?? (kind === 'plans' ? `plan_${user.uid}_${data.patientId}_${data.planMonth}` : kind === 'habits' ? `habit_${user.uid}_${data.date}` : undefined);
  const recordRef = recordId ? doc(records, recordId) : doc(records);
  const now = new Date().toISOString();
  const payload = JSON.stringify({ ...(kind === 'habits' ? { water: 0 } : {}), ...normalizeCarePayload(kind, data), id: recordRef.id });
  if (payload.length > 750000) throw new Error('La imagen es demasiado grande para guardarla. Selecciona una más pequeña.');
  const record: MobileCloudRecord = { id: recordRef.id, kind, ownerId: parent?.ownerId ?? user.uid, patientId: kind === 'patients' ? recordRef.id : String(data.patientId ?? user.uid), patientEmail: parent?.patientEmail ?? (kind === 'patients' ? String(data.email).toLowerCase() : user.email?.toLowerCase() ?? ''), authorId: user.uid, payload, createdAt: now, updatedAt: now, archived: false, feedback: '', approved: false };
  return runTransaction(db, async (tx) => {
    const prior = await tx.get(recordRef);
    if (!prior.exists()) {
      if (id) throw new Error('El registro ya no está disponible.');
      tx.set(recordRef, record);
      return record;
    }
    const previous = prior.data() as MobileCloudRecord;
    if (previous.archived || previous.kind !== kind || (kind !== 'habits' && !id)) throw new Error('El registro ya existe o no está disponible.');
    const updatedPayload = JSON.stringify(updateCarePayload(previous, data));
    if (updatedPayload.length > 750000) throw new Error('El registro es demasiado grande para guardarlo.');
    tx.update(recordRef, { payload: updatedPayload, updatedAt: now });
    return { ...previous, payload: updatedPayload, updatedAt: now };
  });
}

export async function updateMobilePhotoReview(id: string, feedback: string, approved?: boolean) {
  const { db } = requireCloud(); const ref = doc(db, 'records', id);
  await runTransaction(db, async (tx) => {
    const current = await tx.get(ref);
    if (!current.exists() || current.data().kind !== 'photos' || current.data().archived) throw new Error('La fotografía no está disponible.');
    tx.update(ref, { feedback: feedback.trim(), ...(approved === undefined ? {} : { approved }), updatedAt: new Date().toISOString() });
  });
}

export async function archiveMobileRecord(id: string, kind: MobileRecordKind) {
  const { db } = requireCloud();
  const ref = doc(db, 'records', id);
  await runTransaction(db, async (tx) => {
    const current = await tx.get(ref);
    if (!current.exists() || current.data().kind !== kind || current.data().archived) throw new Error('El registro no está disponible.');
    tx.update(ref, { archived: true, updatedAt: new Date().toISOString() });
  });
}
