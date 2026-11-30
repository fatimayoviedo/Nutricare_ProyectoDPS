import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';

const projectId = 'demo-nutricare';
const auth = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const app = 'http://127.0.0.1:8085';
const password = 'NutriCareLocal123!';
const now = new Date();
const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
const month = date.slice(0, 7);
const fixture = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8180 } });

async function account(role) {
  const email = role + Date.now() + '@example.com';
  const response = await fetch(auth + '/accounts:signUp?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  });
  assert.equal(response.ok, true);
  const { localId: id } = await response.json();
  const verification = await fetch(auth + '/accounts:update?key=demo-key', {
    method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: id, emailVerified: true }),
  });
  assert.equal(verification.ok, true);
  return { id, name: role === 'patient' ? 'Paciente móvil' : 'Nutricionista móvil', email, role };
}

const expo = spawn(process.execPath, ['node_modules/expo/bin/cli', 'start', '--offline', '--port', '8085'], {
  cwd: new URL('../mobile', import.meta.url),
  env: {
    ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1',
    EXPO_PUBLIC_USE_FIREBASE_EMULATORS: 'true', EXPO_PUBLIC_FIREBASE_API_KEY: 'demo-key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: projectId + '.firebaseapp.com',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: projectId, EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: projectId + '.appspot.com',
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '123', EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:mobiletest',
  },
  stdio: 'inherit',
});

let browser;
try {
  const professional = await account('nutritionist');
  const patient = await account('patient');
  await fixture.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([professional, patient].map((item) => setDoc(doc(db, 'users', item.id), item)));
    const createdAt = now.toISOString();
    const patientId = 'mobile-fixture-patient';
    async function seed(id, kind, data, authorId = professional.id, feedback = '') {
      await setDoc(doc(db, 'records', id), {
        id, kind, ownerId: professional.id, patientId, patientEmail: patient.email, authorId,
        payload: JSON.stringify({ ...data, id, patientId }),
        createdAt, updatedAt: createdAt, archived: false, feedback, approved: false,
      });
    }
    await seed(patientId, 'patients', { ...patient, heightCm: 170, dateOfBirth: '1990-05-01', status: 'active', objective: 'Seguimiento' });
    await seed('mobile-fixture-weight', 'measurements', { date, weightKg: 71.2, bmi: 24.6, heightCm: 170, additionalMeasurements: [] });
    await seed('mobile-fixture-plan', 'plans', {
      title: 'Plan de integración móvil', objective: 'Indicaciones personalizadas', planMonth: month, active: true,
      meals: [{ id: 'breakfast', title: 'Avena remota', description: 'Avena con fruta', time: '07:00', portion: '1 taza' }],
    });
    await seed('mobile-fixture-consultation', 'consultations', { date: date + 'T23:55', patientName: patient.name, status: 'scheduled', notes: 'Consulta de prueba remota' });
    await seed('mobile-fixture-photo', 'photos', {
      mealId: 'breakfast', comment: 'Foto compartida desde web', createdAt,
      image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA6sAAAAASUVORK5CYII=',
    }, patient.id, 'Respuesta clínica de prueba');
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if (await (await fetch(app + '/status')).text() === 'packager-status:running') break; } catch {}
    if (attempt === 59) throw new Error('Expo no inició.');
    await wait(4000);
  }
  browser = await chromium.launch({ channel: 'chrome' });
  async function login(user) {
    const page = await (await browser.newContext()).newPage();
    await page.goto(app + '/login', { timeout: 180000 });
    await page.getByPlaceholder('nombre@correo.com').fill(user.email, { timeout: 90000 });
    await page.locator('input[type=password]').fill(password);
    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    return page;
  }
  const patientPage = await login(patient);
  await patientPage.getByText('Avena remota', { exact: true }).waitFor({ timeout: 90000 });
  const checkbox = patientPage.getByRole('checkbox').first();
  await checkbox.click();
  await patientPage.getByText('1 de 7 días siguiendo tu plan').waitFor({ timeout: 30000 });
  await patientPage.reload();
  await patientPage.getByText('1 de 7 días siguiendo tu plan').waitFor({ timeout: 90000 });
  await patientPage.goto(app + '/monthly-plan');
  await patientPage.getByText('Indicaciones personalizadas', { exact: true }).waitFor({ timeout: 90000 });
  await patientPage.goto(app + '/progress');
  await patientPage.getByText('71.2 kg', { exact: true }).waitFor({ timeout: 90000 });
  await patientPage.goto(app + '/saved-photos');
  await patientPage.getByText('Respuesta clínica de prueba', { exact: true }).waitFor({ timeout: 90000 });
  await patientPage.goto(app + '/plan');
  await patientPage.getByRole('button', { name: 'Agregar foto' }).click({ timeout: 90000 });
  const chooser = patientPage.waitForEvent('filechooser');
  await patientPage.getByRole('button', { name: 'Elegir de galería' }).click();
  await (await chooser).setFiles({
    name: 'comida.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA6sAAAAASUVORK5CYII=', 'base64'),
  });
  const newPhotoComment = 'Fotografía nueva desde Expo';
  await patientPage.getByPlaceholder('Ej. Cambié arroz por papa').fill(newPhotoComment);
  await patientPage.getByRole('button', { name: 'Guardar fotografía' }).click();
  await patientPage.getByText('Fotografía guardada', { exact: true }).waitFor({ timeout: 30000 });
  await patientPage.getByRole('button', { name: 'Ver fotografías guardadas', exact: true }).click();
  console.log('Paciente: sesión, plan, meta semanal persistida, progreso y carga remota de foto.');

  const nutritionist = await login(professional);
  await nutritionist.getByText('Consulta de prueba remota', { exact: true }).waitFor({ timeout: 90000 });
  await nutritionist.goto(app + '/plan');
  await nutritionist.getByText('Plan de integración móvil', { exact: true }).waitFor({ timeout: 90000 });
  await nutritionist.goto(app + '/patients');
  await nutritionist.getByText(patient.name, { exact: true }).waitFor({ timeout: 90000 });
  await nutritionist.goto(app + '/photo-feedback');
  await nutritionist.getByText(newPhotoComment, { exact: true }).waitFor({ timeout: 90000 });
  const reviewed = 'Nueva respuesta guardada desde Expo';
  const photoCard = nutritionist.getByText(newPhotoComment, { exact: true }).locator('../..');
  await photoCard.getByPlaceholder('Escribe una recomendación clara para el paciente').fill(reviewed);
  await photoCard.getByRole('button', { name: 'Enviar comentario' }).click();
  await patientPage.getByText(reviewed, { exact: true }).waitFor({ timeout: 30000 });
  console.log('Nutricionista: sesión, consulta, planes, expediente y respuesta sincronizada con el paciente.');

  for (const [role, label] of [['patient', 'Paciente'], ['nutritionist', 'Nutricionista']]) {
    const registration = await (await browser.newContext()).newPage();
    const name = `${label} Registro`;
    const email = `registro-${role}-${Date.now()}@example.com`;
    await registration.goto(app + '/register');
    await registration.getByLabel('Nombre completo', { exact: true }).fill(name, { timeout: 90000 });
    await registration.getByLabel('Correo electrónico', { exact: true }).fill(email);
    await registration.getByRole('radio', { name: label }).click();
    await registration.getByLabel('Contraseña', { exact: true }).fill(password);
    await registration.getByLabel('Confirmar contraseña', { exact: true }).fill(password);
    await registration.getByRole('checkbox', { name: 'Acepto el tratamiento responsable de mis datos.' }).click();
    await registration.getByRole('button', { name: 'Crear cuenta' }).click();
    const dashboardTitle = role === 'patient' ? `¡Hola, ${label}!` : 'Agenda';
    await registration.getByText(dashboardTitle, { exact: true }).waitFor({ timeout: 30000 });
    assert.equal(await registration.getByText('Verifica tu correo', { exact: true }).isVisible(), role === 'patient');
    await fixture.withSecurityRulesDisabled(async (context) => {
      const profiles = await getDocs(query(collection(context.firestore(), 'users'), where('email', '==', email)));
      assert.equal(profiles.size, 1);
      assert.equal(profiles.docs[0].data().role, role);
    });
    await registration.reload();
    await registration.getByText(dashboardTitle, { exact: true }).waitFor({ timeout: 30000 });
    await registration.context().close();
  }
  console.log('Registro desde la interfaz, rol en Firestore y restauración de sesión para ambos perfiles.');
} finally {
  if (browser) await browser.close();
  expo.kill();
  await fixture.cleanup();
}
