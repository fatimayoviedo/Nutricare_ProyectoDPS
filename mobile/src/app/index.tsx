import { Redirect } from 'expo-router';

import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/context/AuthContext';

export default function IndexScreen() {
  const { user, isReady, pendingGoogleProfile } = useAuth();
  if (!isReady) return <LoadingScreen />;
  if (pendingGoogleProfile) return <Redirect href="/select-role" />;
  return <Redirect href={user ? '/(tabs)' : '/login'} />;
}
