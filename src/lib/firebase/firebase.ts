import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { demoModeEnabled, firebaseConfig, isFirebaseConfigured } from "./config";

export { isFirebaseConfigured } from "./config";

if (!isFirebaseConfigured && !demoModeEnabled) {
  throw new Error("Completa las variables NEXT_PUBLIC_FIREBASE_* para iniciar NutriCare.");
}

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const useFirebaseEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
if (firebaseApp && useFirebaseEmulators) {
  if (!firebaseConfig.projectId?.startsWith('demo-')) throw new Error('Los emuladores requieren un proyecto demo-.');
  const auth = getAuth(firebaseApp);
  if (!auth.emulatorConfig) connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true});
}

