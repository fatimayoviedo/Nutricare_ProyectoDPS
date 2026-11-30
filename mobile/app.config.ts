import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const app: ExpoConfig = {
    ...config,
    name: config.name ?? 'NutriCare',
    slug: config.slug ?? 'nutricare-mobile',
  };
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const suffix = '.apps.googleusercontent.com';
  if (!iosClientId?.endsWith(suffix)) return app;

  const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.slice(0, -suffix.length)}`;
  return {
    ...app,
    plugins: [
      ...(app.plugins ?? []),
      ['@react-native-google-signin/google-signin', { iosUrlScheme }],
    ],
  };
};
