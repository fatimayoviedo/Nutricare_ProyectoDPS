# NutriCare

**Fátima Yesenia Oviedo Martínez · OM160481**

Proyecto de cátedra de DPS · Universidad Don Bosco · Entrega individual

NutriCare busca darle seguimiento a un plan nutricional entre consultas. La nutricionista puede preparar el plan desde la web y el paciente puede abrirlo en el teléfono, marcar las comidas que completó y enviar una foto con un comentario. Así, cuando se revisa el progreso, también queda registro de lo que pasó entre una cita y la siguiente.

[Abrir NutriCare en Vercel](https://nutricare-rho.vercel.app)

## Qué se puede hacer

| Perfil | Funciones |
| --- | --- |
| **Nutricionista** | Crear, editar y archivar expedientes. Registrar mediciones y calcular el IMC. Programar consultas, asignar planes y responder a las fotografías de los pacientes. |
| **Paciente** | Consultar el plan, las citas y las mediciones de su expediente. Marcar comidas, ver la meta semanal, subir fotos y leer la retroalimentación. |

El expediente y la cuenta se crean por separado. La nutricionista registra el correo en el expediente. El paciente crea su propia cuenta con ese correo y lo verifica para poder consultar los registros que le compartieron.

## Cómo está organizado

La web está hecha con React y Next.js. En `mobile/` está la app de React Native con Expo Router. Ambas usan Firebase Authentication para el acceso y Firestore para guardar y consultar los mismos datos.

- [`src/app/`](src/app/) contiene las páginas de la web. [`mobile/src/app/`](mobile/src/app/) contiene las pantallas de la app.
- [`src/domain/`](src/domain/) reúne la lógica que comparten las dos versiones, como el cálculo de la meta semanal y la lectura de registros creados con formatos anteriores.
- [`firestore.rules`](firestore.rules) define qué puede leer y modificar cada perfil. Firestore guarda los perfiles en `users`, las preferencias en `settings` y los expedientes y demás registros en `records`.
- [`tests/`](tests/) contiene las pruebas de permisos, lógica compartida y recorridos en navegador.

## Cómo ejecutarlo

Desde la raíz del repositorio, con Node.js y pnpm instalados, ejecuta `pnpm install --frozen-lockfile`. Copia `.env.example` a `.env.local` y `mobile/.env.example` a `mobile/.env`. Completa cada archivo con los valores de tu proyecto Firebase. Usa el mismo proyecto para ambas versiones.

| Quiero abrir… | Comando desde la raíz |
| --- | --- |
| La web en `http://localhost:3000` | `pnpm dev` |
| La app Expo en el navegador, en `http://localhost:8082` | `pnpm --filter mobile web:8082` |
| Una compilación de desarrollo en Android | `pnpm --filter mobile android` |

El acceso con Google en Android requiere registrar en Firebase la huella SHA-1 de la compilación instalada. La [guía web](docs/WEB-FIREBASE.md) y la [guía móvil](mobile/README-FIREBASE.md) explican la configuración y las pruebas paso a paso.
