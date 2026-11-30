import { spawn } from 'node:child_process';

const projectId = 'demo-nutricare';
const expo = spawn(process.execPath, ['node_modules/expo/bin/cli', 'start', '--offline', '--port', '8085'], {
  cwd: new URL('../mobile', import.meta.url),
  env: {
    ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1',
    EXPO_PUBLIC_USE_FIREBASE_EMULATORS: 'true', EXPO_PUBLIC_FIREBASE_API_KEY: 'demo-key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: `${projectId}.firebaseapp.com`, EXPO_PUBLIC_FIREBASE_PROJECT_ID: projectId,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: `${projectId}.appspot.com`, EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '123',
    EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:mobiletest',
  },
  stdio: 'inherit',
});
expo.on('exit', code => process.exit(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => expo.kill(signal));
