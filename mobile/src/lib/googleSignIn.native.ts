import Constants from 'expo-constants';
import { GoogleAuthProvider, signInWithCredential, type Auth } from 'firebase/auth';
import { Platform } from 'react-native';

function loadGoogleSignIn() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
}

export async function signInWithGoogle(auth: Auth) {
  if (Constants.executionEnvironment === 'storeClient') {
    throw new Error('Para usar Google, abre NutriCare en una compilación de desarrollo o en la app instalada.');
  }
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!webClientId || (Platform.OS === 'ios' && !iosClientId)) {
    throw new Error('Esta compilación aún no tiene configurado el acceso con Google.');
  }
  const { GoogleSignin, isSuccessResponse } = loadGoogleSignIn();
  GoogleSignin.configure({ webClientId, iosClientId });
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  if (!isSuccessResponse(result)) return;
  if (!result.data.idToken) throw new Error('Google no devolvió una credencial para iniciar sesión.');
  await signInWithCredential(auth, GoogleAuthProvider.credential(result.data.idToken));
}

export async function signOutFromGoogle() {
  if (Constants.executionEnvironment === 'storeClient') return;
  const { GoogleSignin } = loadGoogleSignIn();
  if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
}
