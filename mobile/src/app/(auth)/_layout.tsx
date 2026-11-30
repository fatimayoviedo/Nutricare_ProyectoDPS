import { Redirect, Stack } from 'expo-router';

import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/context/AuthContext';

export default function AuthLayout() {
  const { user, isReady, pendingGoogleProfile } = useAuth();
  if (!isReady) return <LoadingScreen />;
  if (pendingGoogleProfile) return <Redirect href="/select-role" />;
  if (user) return <Redirect href="/(tabs)" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
