import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

const emulatorApi = 'http://127.0.0.1:9099';
const expoApp = 'http://127.0.0.1:8085';

function openPage(page: Page, url: string) {
  return page.goto(url, { waitUntil: 'domcontentloaded' });
}

async function loginOnExpo(page: Page, email: string) {
  await openPage(page, `${expoApp}/login`);
  await page.getByPlaceholder('nombre@correo.com').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaSegura123!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/');
}

async function findEmailAction(request: APIRequestContext, email: string, requestType: string) {
  const response = await request.get(`${emulatorApi}/emulator/v1/projects/demo-nutricare/oobCodes`);
  expect(response.ok()).toBeTruthy();
  const { oobCodes } = await response.json() as { oobCodes: { email: string; requestType: string; oobCode: string }[] };
  const action = oobCodes.findLast((item) => item.email === email && item.requestType === requestType);
  if (!action) throw new Error(`No se generó el enlace ${requestType} en el emulador.`);
  return action.oobCode;
}

async function register(page:Page, email:string, role:string) {
  await openPage(page, '/registro');
  await expect(page.getByRole('button',{name:'Crear cuenta',exact:true})).toBeEnabled();
  await page.getByLabel('Nombre completo').fill(role === 'nutritionist' ? 'Nutricionista Prueba' : 'Paciente Prueba');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Tipo de cuenta').selectOption(role);
  await page.getByLabel('Contraseña',{exact:true}).fill('PruebaSegura123!');
  await page.getByLabel('Confirmar',{exact:true}).fill('PruebaSegura123!');
  await page.getByRole('button',{name:'Crear cuenta',exact:true}).click();
  await expect(page).toHaveURL(/dashboard/);
}

async function createIntegrationAccount(request: APIRequestContext, email: string, role: 'patient' | 'nutritionist') {
  const api = `${emulatorApi}/identitytoolkit.googleapis.com/v1`;
  const password = 'PruebaSegura123!';
  const name = role === 'patient' ? 'Paciente Prueba' : 'Nutricionista Prueba';
  const registration = await request.post(`${api}/accounts:signUp?key=demo-key`, { data: { email, password, displayName: name } });
  expect(registration.ok()).toBeTruthy();
  const { localId: id } = await registration.json() as { localId: string };
  const verified = await request.post(`${api}/accounts:update?key=demo-key`, {
    headers: { Authorization: 'Bearer owner' }, data: { localId: id, emailVerified: true },
  });
  expect(verified.ok()).toBeTruthy();
  const fields = Object.fromEntries(Object.entries({ id, name, email, role }).map(([key, value]) => [key, { stringValue: value }]));
  const profile = await request.patch(`http://127.0.0.1:8180/v1/projects/demo-nutricare/databases/(default)/documents/users/${id}`, {
    headers: { Authorization: 'Bearer owner' }, data: { fields },
  });
  expect(profile.ok()).toBeTruthy();
}

async function loginOnWeb(page: Page, email: string) {
  await openPage(page, '/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaSegura123!');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test('flujo web y Expo con intercambio bidireccional entre paciente y nutricionista',async({browser,request})=>{
  test.setTimeout(900000);
  const suffix=Date.now();
  const patientEmail=`patient${suffix}@example.com`;
  const professional=await browser.newContext(); const patientContext=await browser.newContext();
  const page=await professional.newPage(); const patientPage=await patientContext.newPage();
  const errors:string[]=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});patientPage.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
  const professionalEmail=`professional${suffix}@example.com`;
  await createIntegrationAccount(request, professionalEmail, 'nutritionist');
  await createIntegrationAccount(request, patientEmail, 'patient');
  await loginOnWeb(page, professionalEmail);
  await openPage(page, '/pacientes/nuevo');
  await page.getByLabel('Nombre completo').fill('Paciente Prueba');
  await page.getByLabel('Correo electrónico').fill(patientEmail);
  await page.getByLabel('Fecha de nacimiento').fill('1995-12-20');
  await page.getByLabel('Estatura (cm)').fill('170');
  await page.getByLabel('Objetivo principal').fill('Objetivo registrado en Firestore');
  await page.getByRole('button',{name:'Crear paciente',exact:true}).click();
  await page.getByRole('button',{name:'Ver pacientes',exact:true}).click();
  await expect(page).toHaveURL(/\/pacientes$/);
  await expect(page.getByText('Paciente Prueba',{exact:true})).toBeVisible();

  await openPage(page, '/mediciones');
  await page.getByRole('button',{name:'Nueva medición'}).click();
  await page.getByRole('combobox',{name:'Paciente',exact:true}).selectOption({label:'Paciente Prueba'});
  await page.getByLabel('Peso (kg)').fill('70');
  await page.getByLabel('Grasa corporal (%)').fill('23');
  await page.getByLabel('Masa muscular (%)').fill('37');
  await page.getByLabel('Edad metabólica').fill('30');
  await page.getByRole('button',{name:'Guardar y calcular IMC'}).click();
  await expect(page.getByRole('cell',{name:'70 kg',exact:true})).toBeVisible();

  await openPage(page, '/consultas/nueva');
  await page.getByRole('combobox',{name:'Paciente',exact:true}).selectOption({label:'Paciente Prueba'});
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
  const date=`${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,'0')}-${String(tomorrow.getDate()).padStart(2,'0')}T15:30`;
  await page.getByLabel('Fecha y hora').fill(date);
  await page.getByRole('button',{name:'Programar consulta'}).click();
  await expect(page).toHaveURL(/\/consultas$/);
  await expect(page.getByText('Paciente Prueba',{exact:true})).toBeVisible();

  await openPage(page, '/planes/nuevo');
  await page.getByRole('combobox',{name:'Paciente',exact:true}).selectOption({label:'Paciente Prueba'});
  await page.getByLabel('Mes asignado').selectOption({index:1});
  await page.getByLabel('Nombre del plan').fill('Plan prueba persistente');
  await page.getByRole('button',{name:'Crear y asignar plan'}).click();
  await expect(page).toHaveURL(/\/planes$/);
  await page.getByLabel('Filtrar por paciente').selectOption({label:'Paciente Prueba'});
  await expect(page.getByRole('heading',{name:'Plan prueba persistente'})).toBeVisible();
  await page.getByRole('link',{name:/Editar menú/}).click();
  await page.getByLabel('Nombre del plan').fill('Plan actualizado');
  await page.getByRole('button',{name:'Guardar cambios del plan'}).click();
  await expect(page).toHaveURL(/\/planes$/);

  await loginOnWeb(patientPage, patientEmail);
  await expect(patientPage.getByRole('checkbox')).toHaveCount(5);
  for(const checkbox of await patientPage.getByRole('checkbox').all()) {await checkbox.click();await expect(checkbox).toBeEnabled();}
  await expect(patientPage.getByText('1 de 7 días',{exact:true})).toBeVisible();
  await patientPage.reload();
  await expect(patientPage.getByRole('checkbox').first()).toBeChecked();
  await expect(patientPage.getByText('1 de 7 días',{exact:true})).toBeVisible();

  await openPage(patientPage, '/comidas');
  await patientPage.getByRole('button',{name:'Agregar fotografía',exact:true}).click();
  const sampleImage = await patientPage.evaluate(() => {const canvas=document.createElement('canvas');canvas.width=100;canvas.height=100;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#0faa91';ctx.fillRect(0,0,100,100);return canvas.toDataURL('image/png').split(',')[1];});
  await patientPage.locator('input[type=file]').setInputFiles({name:'comida.png',mimeType:'image/png',buffer:Buffer.from(sampleImage,'base64')});
  await patientPage.getByLabel('Comentario opcional').fill('Mi comida de prueba');
  await patientPage.getByRole('button',{name:'Guardar fotografía',exact:true}).click();
  await expect(patientPage.getByText(/Fotografía guardada\. Solo estará disponible/)).toBeVisible();
  await expect(patientPage.getByText('Mi comida de prueba',{exact:true})).toBeVisible();
  await patientPage.reload();
  await expect(patientPage.getByText('Mi comida de prueba',{exact:true})).toBeVisible();
  await expect(patientPage.locator('img').last()).toHaveJSProperty('naturalWidth',100);

  const mobilePatient = await patientContext.newPage();
  await loginOnExpo(mobilePatient, patientEmail);
  await expect(mobilePatient.getByText('1 de 7 días siguiendo tu plan', { exact: true })).toBeVisible();
  await expect(mobilePatient.getByText('Meta semanal 14%', { exact: true })).toBeVisible();
  await openPage(mobilePatient, `${expoApp}/profile`);
  await expect(mobilePatient.getByText('1995-12-20', {exact:true})).toBeVisible();
  await expect(mobilePatient.getByText('Objetivo registrado en Firestore', {exact:true})).toBeVisible();
  await openPage(mobilePatient, `${expoApp}/progress`);
  await expect(mobilePatient.getByText('70.0 kg', {exact:true})).toBeVisible();
  await openPage(mobilePatient, `${expoApp}/plan`);
  await expect(mobilePatient.getByText('Plan actualizado', {exact:true})).toBeVisible();
  await openPage(mobilePatient, `${expoApp}/saved-photos`);
  await expect(mobilePatient.getByText('Mi comida de prueba', {exact:false})).toBeVisible();
  const mobileProfessional = await professional.newPage();
  await loginOnExpo(mobileProfessional, professionalEmail);
  await expect(mobileProfessional.getByText('Paciente Prueba', { exact: true })).toBeVisible();
  await openPage(mobileProfessional, `${expoApp}/patients`);
  await expect(mobileProfessional.getByText('Paciente Prueba', { exact: true })).toBeVisible();

  await openPage(page, '/fotografias');
  await page.getByRole('button',{name:'Ver y comentar'}).click();
  await page.getByLabel('Comentario para el paciente').fill('Retroalimentación de prueba guardada');
  await page.getByRole('button',{name:'Guardar comentario',exact:true}).click();
  await page.getByRole('alertdialog').getByRole('button').last().click();
  await expect(page.getByRole('alertdialog')).toContainText(/guardad/i);
  await page.getByRole('alertdialog').getByRole('button').last().click();
  await page.getByRole('button',{name:'Aprobar fotografía',exact:true}).click();
  await expect(page.getByRole('button',{name:'Fotografía aprobada',exact:true})).toBeVisible();
  await expect(patientPage.getByText('Retroalimentación de prueba guardada',{exact:true})).toBeVisible();
  await expect(patientPage.getByText('Aprobada',{exact:true})).toBeVisible();
  await expect(mobilePatient.getByText('Retroalimentación de prueba guardada',{exact:true})).toBeVisible();

  await openPage(mobilePatient, `${expoApp}/plan`);
  await mobilePatient.getByRole('button', { name: 'Agregar foto' }).first().click();
  const chooser = mobilePatient.waitForEvent('filechooser');
  await mobilePatient.getByRole('button', { name: 'Elegir de galería' }).click();
  await (await chooser).setFiles({name:'desde-expo.png',mimeType:'image/png',buffer:Buffer.from(sampleImage,'base64')});
  await mobilePatient.getByPlaceholder('Ej. Cambié arroz por papa').fill('Fotografía creada desde Expo');
  await mobilePatient.getByRole('button', { name: 'Guardar fotografía' }).click();
  await expect(mobilePatient.getByText('Fotografía guardada', {exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Fotografía creada desde Expo', {exact:true})).toBeVisible();
  await expect(patientPage.getByText('Fotografía creada desde Expo', {exact:true})).toBeVisible();

  const webAgenda = await professional.newPage();
  await openPage(webAgenda, '/consultas');
  await expect(webAgenda.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible();
  await openPage(mobileProfessional, `${expoApp}/new-appointment`);
  await mobileProfessional.getByRole('button', { name: 'Paciente Prueba', exact: true }).click();
  await mobileProfessional.getByLabel('Tipo de consulta', { exact: true }).fill('Consulta creada en Expo');
  await mobileProfessional.getByRole('button', { name: 'Guardar consulta', exact: true }).click();
  await expect(mobileProfessional).toHaveURL(url => url.pathname === '/appointments');
  await expect(webAgenda.getByText(/^Consulta creada en Expo · Programada/)).toBeVisible();
  await mobileProfessional.getByRole('button', { name: 'Editar consulta', exact: true }).first().click();
  await mobileProfessional.getByRole('button', { name: 'Completada', exact: true }).click();
  await mobileProfessional.getByRole('button', { name: 'Guardar consulta', exact: true }).click();
  await expect(webAgenda.getByText(/^Consulta creada en Expo · Completada/)).toBeVisible();

  const webPlans = await professional.newPage();
  await openPage(webPlans, '/planes');
  await webPlans.getByLabel('Filtrar por paciente').selectOption({ label: 'Paciente Prueba' });
  await openPage(mobileProfessional, `${expoApp}/plan`);
  await mobileProfessional.getByRole('button', { name: 'Editar plan', exact: true }).click();
  await mobileProfessional.getByLabel('Nombre del plan', { exact: true }).fill('Plan editado desde Expo');
  await mobileProfessional.getByRole('button', { name: 'Guardar plan', exact: true }).click();
  await expect(webPlans.getByRole('heading', { name: 'Plan editado desde Expo', exact: true })).toBeVisible();

  await openPage(mobilePatient, `${expoApp}/preferences`);
  await mobilePatient.getByRole('switch', { name: 'Próximas consultas', exact: true }).click();
  await mobilePatient.getByRole('button', { name: 'Guardar preferencias', exact: true }).click();
  await expect(mobilePatient.getByText('Preferencias guardadas en tu cuenta.', { exact: true })).toBeVisible();
  const webPreferences = await patientContext.newPage();
  await openPage(webPreferences, '/perfil');
  await webPreferences.getByRole('button', { name: /Notificaciones Recordatorios/ }).click();
  await expect(webPreferences.getByRole('switch', { name: 'Próximas consultas', exact: true })).not.toBeChecked();

  await openPage(mobilePatient, `${expoApp}/edit-plan`);
  await expect(mobilePatient).toHaveURL(url => url.pathname === '/');
  await openPage(mobilePatient, `${expoApp}/profile`);
  await mobilePatient.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
  await mobilePatient.getByRole('button',{name:'Sí, cerrar sesión',exact:true}).click();
  await expect(mobilePatient).toHaveURL(url => url.pathname === '/login');
  await openPage(mobilePatient, `${expoApp}/plan`);
  await expect(mobilePatient).toHaveURL(url => url.pathname === '/login');
  await expect(mobilePatient.getByText('Plan editado desde Expo', {exact:true})).toHaveCount(0);
  await openPage(patientPage, '/progreso');
  await expect(patientPage.getByRole('heading',{name:'70 kg'})).toBeVisible();
  await openPage(patientPage, '/historial');
  await expect(patientPage.getByText(/70 kg · IMC/)).toBeVisible();
  await patientPage.setViewportSize({width:390,height:844});
  await expect(patientPage.getByRole('heading',{name:'Historial de registros'})).toBeVisible();
  expect(await patientPage.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await patientPage.screenshot({path:'.local-tools/qa-historial-mobile.png',fullPage:true});
  await openPage(page, '/pacientes');
  await page.getByRole('button', { name: 'Archivar a Paciente Prueba' }).click();
  await page.getByRole('button', { name: 'Sí, archivar' }).click();
  await expect(page.getByText(/Paciente archivado correctamente/)).toBeVisible();
  await expect(page.getByText('No hay pacientes para mostrar')).toBeVisible();
  await openPage(page, '/historial');
  await page.getByLabel('Estado', { exact: true }).selectOption('archived');
  await expect(page.getByText('Pacientes · Archivado', { exact: true })).toBeVisible();
  await expect(page.getByRole('paragraph').filter({ hasText: /^Objetivo registrado en Firestore$/ })).toBeVisible();
  await openPage(mobileProfessional, `${expoApp}/history`);
  await mobileProfessional.getByRole('button', { name: 'Archivados', exact: true }).click();
  await expect(mobileProfessional.getByText('Expediente · Archivado', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  await professional.close();await patientContext.close();
});

test('el registro muestra los errores de los campos obligatorios', async ({ page }) => {
  await openPage(page, '/registro');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Ingresa tu nombre completo', { exact: true })).toBeVisible();
  await expect(page.getByText('Ingresa un correo válido', { exact: true })).toBeVisible();
  await expect(page.getByText('Usa al menos 8 caracteres', { exact: true })).toBeVisible();

  await page.getByLabel('Nombre completo').fill('Paciente de prueba');
  await page.getByLabel('Correo electrónico').fill('validacion@example.com');
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaSegura123!');
  await page.getByLabel('Confirmar', { exact: true }).fill('Confirmación distinta');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Las contraseñas no coinciden', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/registro$/);
});

test('perfil, preferencias, contraseña, recuperación y cierre de sesión',async({page, request})=>{
  const email=`security${Date.now()}@example.com`;
  await register(page,email,'patient');
  await openPage(page, '/perfil');
  await page.getByRole('button',{name:/Datos personales/}).click();
  await page.getByLabel('Nombre completo').fill('Nombre actualizado');
  await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
  await expect(page.getByText('Tus datos personales se actualizaron correctamente.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Nombre actualizado'})).toBeVisible();
  await page.getByRole('button',{name:/Notificaciones Recordatorios/}).click();
  await page.getByRole('switch',{name:'Próximas consultas',exact:true}).click();
  await page.getByRole('button',{name:'Guardar preferencias'}).click();
  await expect(page.getByText('Preferencias guardadas en tu cuenta.')).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:/Notificaciones Recordatorios/}).click();
  await expect(page.getByRole('switch',{name:'Próximas consultas',exact:true})).not.toBeChecked();
  await page.getByRole('button',{name:/Seguridad Contraseña/}).click();
  await page.getByLabel('Contraseña actual').fill('PruebaSegura123!');
  await page.getByLabel('Nueva contraseña',{exact:true}).fill('NuevaPrueba123!');
  await page.getByLabel('Confirmar contraseña',{exact:true}).fill('NuevaPrueba123!');
  await page.getByRole('button',{name:'Cambiar contraseña',exact:true}).click();
  await expect(page.getByText('Tu contraseña se actualizó correctamente.')).toBeVisible();
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
  await page.getByRole('button',{name:'Sí, cerrar sesión',exact:true}).click();
  await expect(page).toHaveURL(/login/);
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña',{exact:true}).fill('NuevaPrueba123!');
  await page.getByRole('button',{name:'Ingresar',exact:true}).click();
  await expect(page).toHaveURL(/dashboard/);
  await openPage(page, '/pacientes');
  await expect(page).toHaveURL(/dashboard/);

  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page.getByRole('button', { name: 'Sí, cerrar sesión', exact: true }).click();
  await openPage(page, '/recuperar-acceso');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByRole('button', { name: 'Enviar instrucciones' }).click();
  await expect(page.getByText(/recibirás instrucciones para restablecer/)).toBeVisible();
  const oobCode = await findEmailAction(request, email, 'PASSWORD_RESET');
  const response = await request.post(`${emulatorApi}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-key`, {
    data: { oobCode, newPassword: 'Recuperada123!' },
  });
  expect(response.ok()).toBeTruthy();
  await openPage(page, '/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill('Recuperada123!');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test('Google exige elegir un rol una sola vez y conserva el rol guardado', async ({ page }) => {
  const email = `google${Date.now()}@example.com`;
  await openPage(page, '/registro');
  const firstPopup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  const widget = await firstPopup;
  await widget.getByRole('button', { name: 'Add new account' }).click();
  await widget.locator('#email-input').fill(email);
  await widget.locator('#display-name-input').fill('Google NutriCare');
  await widget.locator('#sign-in').click();
  await expect(page).toHaveURL(/\/seleccionar-rol$/);
  await openPage(page, '/dashboard');
  await expect(page).toHaveURL(/\/seleccionar-rol$/);
  const continueButton = page.getByRole('button', { name: 'Continuar', exact: true });
  await expect(continueButton).toBeDisabled();
  await page.getByRole('radio', { name: /Soy nutricionista/ }).check();
  await continueButton.click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await openPage(page, '/pacientes');
  await expect(page.getByRole('heading', { name: 'Pacientes', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page.getByRole('button', { name: 'Sí, cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/login');
  const returningPopup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  const returningWidget = await returningPopup;
  await returningWidget.getByText(email, { exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await openPage(page, '/pacientes');
  await expect(page.getByRole('heading', { name: 'Pacientes', exact: true })).toBeVisible();
});
