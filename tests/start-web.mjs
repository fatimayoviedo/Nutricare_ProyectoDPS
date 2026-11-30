import { spawn, spawnSync } from 'node:child_process';
const env = {...process.env, NEXT_PUBLIC_FIREBASE_API_KEY:'demo-key', NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:'demo-nutricare.firebaseapp.com',NEXT_PUBLIC_FIREBASE_PROJECT_ID:'demo-nutricare',NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:'demo-nutricare.appspot.com',NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:'123',NEXT_PUBLIC_FIREBASE_APP_ID:'1:123:web:test',NEXT_PUBLIC_USE_FIREBASE_EMULATORS:'true',NUTRICARE_BUILD_DIR:'.next-test',NEXT_TELEMETRY_DISABLED:'1'};
const cli = 'node_modules/next/dist/bin/next';
const mode = process.env.NUTRICARE_TEST_PRODUCTION;
const stable = mode === '1' || mode === 'reuse';
if (mode === '1') {
  const build = spawnSync(process.execPath, [cli, 'build'], { env, stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}
const child = spawn(process.execPath,[cli,...(stable ? ['start'] : ['dev','--webpack']),'--hostname','127.0.0.1','--port','3011'],{env,stdio:'inherit'});
child.on('exit',code=>process.exit(code??1));
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
