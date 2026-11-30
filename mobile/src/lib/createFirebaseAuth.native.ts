import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import type { Persistence } from 'firebase/auth';

export function createFirebaseAuth(app: FirebaseApp) {
  // Metro resolves the React Native Firebase entry point, which provides this export.
  const { getReactNativePersistence } = firebaseAuth as typeof firebaseAuth & {
    getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
  };
  try {
    return firebaseAuth.initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 'auth/already-initialized') {
      return firebaseAuth.getAuth(app);
    }
    throw error;
  }
}
