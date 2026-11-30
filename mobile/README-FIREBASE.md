# NutriCare móvil + Firebase

La aplicación móvil usa el proyecto Firebase `nutricare-d913a`.

## Configuración local

1. Copia `mobile/.env.example` como `mobile/.env`.
2. Completa las variables `EXPO_PUBLIC_FIREBASE_*` con la configuración de la aplicación web de Firebase.
3. Ejecuta desde `mobile/`:

```powershell
$env:EXPO_HOME = (Join-Path (Get-Location) '.expo-home')
$env:EXPO_NO_TELEMETRY = '1'
npx expo start
```

## Datos persistidos

- `users/{uid}`: perfil y rol de Firebase Authentication.
- `records/{id}`: expedientes, mediciones, consultas, planes y fotografías.
- El campo `payload` contiene el JSON del módulo y conserva el mismo contrato que la aplicación web.
- Cuando Firebase está configurado, la navegación de ambos perfiles usa sus registros remotos. El paciente necesita un correo verificado que coincida con el del expediente compartido.
- La aplicación nativa conserva la sesión de Firebase Authentication con AsyncStorage. Los expedientes, mediciones, planes, consultas y fotografías reciben cambios de Firestore en tiempo real.
- La meta semanal cuenta los días de los últimos siete en que el paciente marcó todas las comidas de su plan. Las fotos guardadas desde el móvil se comprimen y se asocian a una comida y a un expediente.
- La app mantiene AsyncStorage como respaldo local cuando Firebase no está configurado.

## Acceso con Google

- La vista de Expo en el navegador usa la ventana de Firebase Authentication. Ejecuta `pnpm web:8082` desde `mobile` y pulsa **Continuar con Google**.
- Los identificadores de Android e iOS son `com.nutricare.mobile`. En `mobile/.env`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` es el ID del cliente web del proveedor Google de Firebase. Para iOS, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` es el `CLIENT_ID` de la configuración SDK de la app iOS. Expo configura el esquema de retorno a partir de ese valor.
- En Android, agrega en **Firebase → Configuración del proyecto → NutriCare Android** la huella SHA-1 del certificado que firma la compilación que vas a instalar. Usa la huella correspondiente a cada compilación de prueba o distribución.
- Para probar Google en un dispositivo, crea una compilación de desarrollo con `pnpm exec expo run:android` o, desde macOS con Xcode, `pnpm exec expo run:ios`. El módulo nativo de Google requiere esa compilación o una app instalada.
- En el primer acceso con Google, selecciona un rol. Cierra sesión y vuelve a entrar con la misma cuenta para comprobar que se conserva el rol de `users/{uid}`.

## Prueba rápida

1. Registra una cuenta desde `src/app/(auth)/register.tsx`.
2. Verifica el correo electrónico.
3. Inicia sesión desde `src/app/(auth)/login.tsx`.
4. Como nutricionista, crea un expediente y una medición.
5. Como paciente, inicia sesión con el mismo correo del expediente y verifica que pueda consultar sus registros.
6. Abre **Plan**, marca las comidas y vuelve a abrir la app para comprobar la sesión y la meta semanal. Abre **Progreso** y verifica que la medición coincida con el historial.
7. En un Android con la app instalada, abre una comida del plan. Sube una foto desde **Galería** y otra desde **Cámara**. En **Fotografías** del perfil de nutricionista, responde a una de ellas y comprueba que el paciente vea la respuesta en **Fotografías guardadas**.
8. En el perfil profesional, edita un expediente desde **Mis pacientes**, programa o edita una cita desde **Ver agenda completa** y crea o edita un plan desde **Planes**. Abre los mismos módulos en la web para comprobar que muestran el cambio.
9. Desde **Perfil**, guarda una opción en **Preferencias de notificaciones** y consulta el **Historial de registros**. Archiva un expediente de prueba desde **Mis pacientes** y selecciónalo con el filtro **Archivados**.

Las reglas de Firestore se administran desde la raíz del proyecto (`firestore.rules`) y deben mantenerse desplegadas con:

```powershell
firebase deploy --only firestore --project nutricare-d913a
```
