import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile as updateFirebaseProfile } from 'firebase/auth';
import { doc, getDoc, runTransaction, setDoc } from 'firebase/firestore';

import { demoAccounts } from '@/data/demo';
import type { RegisterPayload, StoredAccount, UserRole, UserSession } from '@/types/auth';
import { firebaseAuth, firestore, firebaseConfigured } from '@/lib/firebase';
import { signInWithGoogle, signOutFromGoogle } from '@/lib/googleSignIn';

const SESSION_KEY = 'nutricare.mobile.session';
const ACCOUNTS_KEY = 'nutricare.mobile.accounts';
const PROFILE_OVERRIDES_KEY = 'nutricare.mobile.profile-overrides';

interface AuthContextValue {
  user: UserSession | null; isReady: boolean;
  pendingGoogleProfile: Pick<UserSession, 'name' | 'email'> | null;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  completeGoogleProfile: (role: UserRole) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  resendVerification: () => Promise<void>;
  updateProfile: (changes: Pick<UserSession, 'name' | 'birthDate'>) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function readRegisteredAccounts(): Promise<StoredAccount[]> {
  const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
  if (!raw) return [];
  try { return JSON.parse(raw) as StoredAccount[]; } catch { return []; }
}

async function readProfileOverrides(): Promise<Record<string, Pick<UserSession, 'name' | 'birthDate'>>> {
  const raw = await AsyncStorage.getItem(PROFILE_OVERRIDES_KEY);
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, Pick<UserSession, 'name' | 'birthDate'>>; } catch { return {}; }
}

function toSession({ password: _password, ...session }: StoredAccount): UserSession { return session; }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [pendingGoogleProfile, setPendingGoogleProfile] = useState<AuthContextValue['pendingGoogleProfile']>(null);

  useEffect(() => {
    if (firebaseConfigured && firebaseAuth && firestore) {
      const unsubscribe = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
        if (!firebaseUser) { setUser(null); setPendingGoogleProfile(null); setIsReady(true); return; }
        try {
          const snapshot = await getDoc(doc(firestore!, 'users', firebaseUser.uid));
          if (firebaseAuth?.currentUser?.uid !== firebaseUser.uid) return;
          const data = snapshot.exists() ? snapshot.data() : {};
          const email = firebaseUser.email ?? '';
          const name = String(data.name ?? firebaseUser.displayName ?? (email.split('@')[0] || 'Usuario'));
          if (!snapshot.exists() && firebaseUser.providerData.some(({ providerId }) => providerId === 'google.com')) {
            setUser(null);
            setPendingGoogleProfile({ name, email });
            return;
          }
          const session: UserSession = {
            id: firebaseUser.uid,
            name,
            email,
            role: (data.role === 'nutritionist' ? 'nutritionist' : 'patient'),
            emailVerified: firebaseUser.emailVerified,
            birthDate: typeof data.birthDate === 'string' ? data.birthDate : undefined,
          };
          await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
          if (firebaseAuth?.currentUser?.uid !== firebaseUser.uid) return;
          setPendingGoogleProfile(null);
          setUser(session);
        } catch {
          if (firebaseAuth?.currentUser?.uid === firebaseUser.uid) {
            setPendingGoogleProfile(null);
            setUser(null);
          }
        }
        finally { setIsReady(true); }
      });
      return unsubscribe;
    }
    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => setUser(raw ? (JSON.parse(raw) as UserSession) : null))
      .catch(() => setUser(null))
      .finally(() => setIsReady(true));
  }, []);

  const persistSession = useCallback(async (session: UserSession) => {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session)); setUser(session);
  }, []);

  const loginWithGoogle = useCallback(async () => {
    if (!firebaseAuth || !firestore) throw new Error('Configura Firebase para iniciar sesión con Google.');
    await signInWithGoogle(firebaseAuth);
  }, []);

  const completeGoogleProfile = useCallback(async (role: UserRole) => {
    const current = firebaseAuth?.currentUser;
    const db = firestore;
    if (!current?.email || !db || !pendingGoogleProfile || !current.providerData.some(({ providerId }) => providerId === 'google.com')) {
      throw new Error('Inicia sesión con Google para continuar.');
    }
    if (role !== 'nutritionist' && role !== 'patient') throw new Error('Selecciona un tipo de cuenta.');
    const ref = doc(db, 'users', current.uid);
    const email = current.email.trim().toLowerCase();
    const chosen = { id: current.uid, email, name: pendingGoogleProfile.name, role };
    const saved = await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(ref);
      if (!existing.exists()) {
        transaction.set(ref, chosen);
        return chosen;
      }
      const data = existing.data();
      if (data.role !== 'nutritionist' && data.role !== 'patient') throw new Error('El perfil tiene un tipo de cuenta inválido.');
      return { ...chosen, name: typeof data.name === 'string' ? data.name : chosen.name, role: data.role as UserRole };
    });
    if (firebaseAuth?.currentUser?.uid !== current.uid) return;
    await persistSession({ ...saved, emailVerified: current.emailVerified });
    setPendingGoogleProfile(null);
  }, [pendingGoogleProfile, persistSession]);

  const login = useCallback(async (email: string, password: string) => {
    if (firebaseConfigured && firebaseAuth) {
      try { await signInWithEmailAndPassword(firebaseAuth, email.trim(), password); return; }
      catch (error) { throw new Error(firebaseErrorMessage(error)); }
    }
    const [registered, overrides] = await Promise.all([readRegisteredAccounts(), readProfileOverrides()]);
    const normalizedEmail = email.trim().toLowerCase();
    const account = [...demoAccounts, ...registered].find(
      (candidate) => candidate.email.toLowerCase() === normalizedEmail && candidate.password === password,
    );
    if (!account) throw new Error('Correo o contraseña incorrectos. Revisa los datos e intenta de nuevo.');
    await persistSession({ ...toSession(account), ...overrides[account.id] });
  }, [persistSession]);

  const resetPassword = useCallback(async (email: string) => {
    if (firebaseConfigured && firebaseAuth) {
      try { await sendPasswordResetEmail(firebaseAuth, email.trim()); return; }
      catch (error) { throw new Error(firebaseErrorMessage(error)); }
    }
    throw new Error('Configura Firebase para recuperar el acceso.');
  }, []);

  const refreshVerification = useCallback(async () => {
    const current = firebaseAuth?.currentUser;
    if (!current) throw new Error('Inicia sesión para verificar tu correo.');
    await current.reload();
    await current.getIdToken(true);
    setUser((previous) => previous ? { ...previous, emailVerified: current.emailVerified } : previous);
    return current.emailVerified;
  }, []);

  const resendVerification = useCallback(async () => {
    const current = firebaseAuth?.currentUser;
    if (!current) throw new Error('Inicia sesión para verificar tu correo.');
    await sendEmailVerification(current);
  }, []);

  const updateProfile = useCallback(async (changes: Pick<UserSession, 'name' | 'birthDate'>) => {
    if (!user) throw new Error('No hay una sesión activa.');
    if (firebaseConfigured && firebaseAuth && firestore) {
      await updateFirebaseProfile(firebaseAuth.currentUser!, { displayName: changes.name });
      await setDoc(doc(firestore, 'users', user.id), { id: user.id, name: changes.name, email: user.email, role: user.role }, { merge: true });
      const next = { ...user, ...changes }; await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next)); setUser(next); return;
    }
    const next = { ...user, ...changes };
    const overrides = await readProfileOverrides();
    await Promise.all([
      AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next)),
      AsyncStorage.setItem(PROFILE_OVERRIDES_KEY, JSON.stringify({ ...overrides, [user.id]: changes })),
    ]);
    setUser(next);
  }, [user]);

  const register = useCallback(async (payload: RegisterPayload) => {
    if (firebaseConfigured && firebaseAuth && firestore) {
      try {
        const credential = await createUserWithEmailAndPassword(firebaseAuth, payload.email.trim(), payload.password);
        await updateFirebaseProfile(credential.user, { displayName: payload.name });
        await setDoc(doc(firestore, 'users', credential.user.uid), { id: credential.user.uid, name: payload.name.trim(), email: payload.email.trim().toLowerCase(), role: payload.role });
        if (payload.role === 'patient') await sendEmailVerification(credential.user);
        await persistSession({ id: credential.user.uid, name: payload.name.trim(), email: payload.email.trim().toLowerCase(), role: payload.role, emailVerified: credential.user.emailVerified });
        return;
      } catch (error) { throw new Error(firebaseErrorMessage(error)); }
    }
    const registered = await readRegisteredAccounts();
    const email = payload.email.trim().toLowerCase();
    if ([...demoAccounts, ...registered].some((account) => account.email.toLowerCase() === email)) {
      throw new Error('Ya existe una cuenta con este correo electrónico.');
    }
    const account: StoredAccount = { ...payload, email, id: `account-${Date.now()}` };
    await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...registered, account]));
    await persistSession(toSession(account));
  }, [persistSession]);

  const logout = useCallback(async () => {
    if (firebaseAuth) {
      const usesGoogle = firebaseAuth.currentUser?.providerData.some(({ providerId }) => providerId === 'google.com');
      await signOut(firebaseAuth);
      if (usesGoogle) await signOutFromGoogle().catch(() => undefined);
    }
    await AsyncStorage.removeItem(SESSION_KEY);
    setPendingGoogleProfile(null);
    setUser(null);
  }, []);
  const value = useMemo(() => ({
    user, isReady, pendingGoogleProfile, login, loginWithGoogle, completeGoogleProfile,
    register, resetPassword, refreshVerification, resendVerification, updateProfile, logout,
  }), [user, isReady, pendingGoogleProfile, login, loginWithGoogle, completeGoogleProfile, register, resetPassword, refreshVerification, resendVerification, updateProfile, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function firebaseErrorMessage(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: string }).code) : '';
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos. Si tu cuenta se creó con Google, usa Continuar con Google.',
    'auth/email-already-in-use': 'Ya existe una cuenta con este correo electrónico.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/invalid-email': 'El correo electrónico no es válido.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  };
  return messages[code] ?? 'No fue posible completar la operación con Firebase.';
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  return context;
}
