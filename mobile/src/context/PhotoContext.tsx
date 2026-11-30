import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SavedPhoto } from '@/types/photo';
import { archiveMobileRecord, decode, watchMobileRecords, saveMobileRecord, updateMobilePhotoReview, cloudReady, type MobileCloudRecord } from '@/lib/cloudRecords';
import { useAuth } from '@/context/AuthContext';
import { firebaseConfigured } from '@/lib/firebase';
import { usePatients } from '@/context/PatientContext';
import { isPersistentMealImage } from '../../../src/domain/careRecords';

const STORAGE_KEY = 'nutricare.mobile.saved-photos';
interface PhotoContextValue {
  photos: SavedPhoto[];
  isReady: boolean;
  addPhoto: (photo: Omit<SavedPhoto, 'id' | 'createdAt'>) => Promise<SavedPhoto>;
  deletePhoto: (id: string) => Promise<void>;
  saveNutritionistComment: (id: string, comment: string, approved?: boolean) => Promise<void>;
}
const PhotoContext = createContext<PhotoContextValue | undefined>(undefined);

const mealLabels: Record<string, string> = { breakfast: 'Desayuno', 'morning-snack': 'Merienda de la mañana', lunch: 'Almuerzo', 'afternoon-snack': 'Merienda de la tarde', dinner: 'Cena' };
function fromRecord(record: MobileCloudRecord): SavedPhoto {
  const photo = decode<SavedPhoto & { image?: string }>(record);
  return {
    ...photo,
    uri: photo.image ?? photo.uri,
    patientId: record.patientId,
    mealType: photo.mealType || mealLabels[photo.mealId ?? ''] || 'Comida',
    createdAt: photo.createdAt || record.createdAt,
    nutritionistComment: record.feedback || undefined,
    approved: record.approved,
  };
}

export function PhotoProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { patients } = usePatients();
  const [photos, setPhotos] = useState<SavedPhoto[]>([]); const [isReady, setIsReady] = useState(false);
  useEffect(() => { if (firebaseConfigured) {
    setPhotos([]); setIsReady(!user);
    if (!user || !cloudReady()) return;
    return watchMobileRecords('photos', user.role === 'patient',
      (records) => { setPhotos(records.map(fromRecord)); setIsReady(true); },
      () => { setPhotos([]); setIsReady(true); });
  } AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
    const stored = raw ? JSON.parse(raw) as SavedPhoto[] : [];
    setPhotos(stored.map((photo) => photo.nutritionistComment === 'Pendiente de revisión por tu nutricionista.' ? { ...photo, nutritionistComment: undefined } : photo));
  }).catch(() => setPhotos([])).finally(() => setIsReady(true)); }, [user]);
  const addPhoto = useCallback(async (input: Omit<SavedPhoto, 'id' | 'createdAt'>) => {
    const photo: SavedPhoto = { ...input, id: `photo-${Date.now()}`, createdAt: new Date().toISOString() };
    if (firebaseConfigured) {
      const { uri, id: _id, ...data } = photo;
      if (!isPersistentMealImage(uri)) throw new Error('La foto debe ser una imagen JPG, PNG o WebP disponible en el expediente.');
      return fromRecord(await saveMobileRecord('photos', { ...data, image: uri, name: 'comida.jpg', mealId: data.mealId || 'lunch' }));
    }
    const next = [photo, ...photos]; await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setPhotos(next); return photo;
  }, [photos]);
  const deletePhoto = useCallback(async (id: string) => { if (firebaseConfigured) { await archiveMobileRecord(id, 'photos'); return; } const next = photos.filter((photo) => photo.id !== id); await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setPhotos(next); }, [photos]);
  const saveNutritionistComment = useCallback(async (id: string, comment: string, approved?: boolean) => {
    if (firebaseConfigured) { await updateMobilePhotoReview(id, comment, approved); return; }
    const next = photos.map((photo) => photo.id === id ? { ...photo, nutritionistComment: comment.trim(), approved: approved ?? photo.approved } : photo);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setPhotos(next);
  }, [photos]);
  const namedPhotos = useMemo(() => {
    const activePatients = new Map(patients.map((patient) => [patient.id, patient.name]));
    return photos.filter((photo) => !firebaseConfigured || !photo.patientId || activePatients.has(photo.patientId))
      .map((photo) => ({ ...photo, patientName: photo.patientName || activePatients.get(photo.patientId ?? '') }));
  }, [patients, photos]);
  const value = useMemo(() => ({ photos: namedPhotos, isReady, addPhoto, deletePhoto, saveNutritionistComment }), [namedPhotos, isReady, addPhoto, deletePhoto, saveNutritionistComment]);
  return <PhotoContext.Provider value={value}>{children}</PhotoContext.Provider>;
}
export function usePhotos() { const context = useContext(PhotoContext); if (!context) throw new Error('usePhotos debe utilizarse dentro de PhotoProvider.'); return context; }
