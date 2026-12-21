# Invitaciones — plataforma de invitaciones de boda

Next.js 16 (App Router, Cache Components) · TypeScript estricto · Tailwind 4 · shadcn/ui · Supabase (Postgres + RLS, Auth, Realtime, Storage).

Arquitectura, esquema y rutas: [docs/arquitectura.md](docs/arquitectura.md).

## Probar en local sin Supabase (más rápido)

```bash
npm install
npm run dev
```

- **http://localhost:3000/dev**: las 51 invitaciones de prueba (3 bodas).
- **http://localhost:3000/login**: sin Supabase aparece un selector de usuarios de prueba
  (super admin, staff y parejas) para entrar al **admin** y al **panel**.

Sin claves de Supabase todo corre sobre una base local **PGlite** en `.data/pglite` con las mismas migraciones,
RLS y funciones que producción; los datos quedan guardados y las migraciones nuevas se aplican solas al arrancar.
Los archivos subidos se guardan en `.data/media`. Para empezar de cero: `npm run dev:reset`.

## Puesta en marcha

### 1. Base de datos (Supabase)

1. Crea un proyecto en Supabase (región recomendada: `us-east-1`, cerca de LatAm y EE. UU.).
2. **SQL Editor → New query**: pega el contenido de un archivo y ejecútalo **una vez**:
   - Proyecto real: [`supabase/setup_produccion.sql`](supabase/setup_produccion.sql). Esquema, RLS, funciones,
     buckets de Storage y catálogo (países, paquetes, plantillas), **sin** bodas de prueba.
   - Proyecto de pruebas: [`supabase/setup_completo.sql`](supabase/setup_completo.sql). Lo mismo más 3 bodas de prueba.
   - Para regenerar ese archivo tras cambiar migraciones: `npm run db:bundle`.
   - Para recargar solo los datos de prueba: ejecuta [`supabase/seed.sql`](supabase/seed.sql).
3. **Authentication → Sign In / Providers → Email**: deja activo *Email*, y desactiva **Allow new users to sign up**
   (solo entran usuarios que invitamos nosotros).
4. **Authentication → URL Configuration**:
   - *Site URL*: `http://localhost:3000` (en producción, tu dominio).
   - *Redirect URLs*: `http://localhost:3000/auth/confirm` y el equivalente de producción.
5. **Authentication → Email Templates**:
   - *Magic Link*:
     ```html
     <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/inicio">Entrar a mi panel</a>
     ```
   - *Invite user* (cuando el admin invita a la pareja):
     ```html
     <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/panel">Ver nuestra boda</a>
     ```
   Así los enlaces funcionan aunque se abran en un dispositivo distinto al que los pidió.
6. **Entrar con Google** (parejas y equipo; solo cuentas que ya existen):
   - Requiere el paso 3: con el registro abierto, cualquier Gmail podría crearse una cuenta.
   - [Google Cloud Console](https://console.cloud.google.com/) → *APIs y servicios → Pantalla de consentimiento de OAuth*:
     tipo *Externo*, nombre y logo de la marca, y **Publicar la app** (en modo prueba solo entran los usuarios de prueba).
   - *Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web*. En *URI de redireccionamiento
     autorizados*: `https://<ref>.supabase.co/auth/v1/callback`.
   - Supabase → **Authentication → Sign In / Providers → Google**: activar y pegar *Client ID* y *Client Secret*.
   - Para entrar, la persona usa el mismo correo con el que la registramos: Supabase vincula Google a esa cuenta.
7. **Authentication → SMTP Settings**: configura Resend (host `smtp.resend.com`, puerto `465`, usuario `resend`,
   contraseña = API key de Resend). El SMTP por defecto de Supabase solo envía unos pocos correos por hora.

### 2. Aplicación

```bash
cp .env.example .env.local   # completa las claves de Supabase y los correos de prueba
npm install
npm run seed:users           # crea super admin, staff y parejas de prueba y los asigna a las bodas
npm run dev
```

Abre http://localhost:3000/login, entra con el correo del super admin y verás las 3 bodas del seed.
Con el correo de la pareja A verás solo *Valentina & Andrés*.

## Landing (fase 7)

`/` es la landing comercial (estática, revalida cada hora). Estructura y tono según
[docs/landing-referencia.md](docs/landing-referencia.md); textos en [src/landing/copy.ts](src/landing/copy.ts).

- Todos los botones van al WhatsApp de ventas: el número se define solo en `src/landing/whatsapp.ts` (dígitos con indicativo).
- Precios, complementos y plantillas visibles salen de la base (editables en `/admin/planes` y `/admin/plantillas`).
- Equivalente en moneda local: según la zona horaria del visitante, con el tipo de cambio de `/admin/paises`.
- Testimonios: solo reales, en [src/landing/testimonials.ts](src/landing/testimonials.ts). Vacío = la sección no aparece.
- Las muestras navegables están en `/muestra/<plantilla>` (el RSVP se simula; no guarda nada).

## Extras (fase 6)

| Función | Dónde |
|---|---|
| Check-in con QR y PIN (personal del salón, sin cuenta) | Admin → boda → Check-in (PIN y enlace) · `/checkin/<código>` |
| Álbum QR de fotos de invitados (bucket privado, descarga .zip) | Admin → boda → Álbum (tarjeta con QR) · `/album/<código>` · Panel → Álbum |
| Mesas | Admin → boda → Mesas · Panel → Mesas (solo lectura) |
| Segundo idioma (inglés) | Grupo con idioma `en` o `?lang=en`; selector ES/EN en la invitación |
| Métricas globales | `/admin/metricas` (ingresos solo super admin) |
| Auditoría | `/admin/auditoria` y Admin → boda → Auditoría |
| Paquetes, precios, plantillas, países | `/admin/planes`, `/admin/plantillas`, `/admin/paises` (super admin) |
| Anonimizar invitados (a solicitud) | Admin → boda → Resumen (super admin) |

En local, la boda de Valentina & Andrés tiene PIN de check-in **1234**.

## WhatsApp

Todo pasa por la cola de `messages`; el código está en `src/lib/whatsapp` y las reglas en
`supabase/migrations/20261220000100_whatsapp_cloud.sql`. Con `WHATSAPP_SEND_ENABLED` distinto de `true` se
**simula**: no se llama a Meta, el mensaje queda marcado como simulado y el invitado sigue «Sin enviar».

### Puesta en marcha

1. **Base de datos (primero).** En Supabase → SQL Editor, ejecuta completo
   `supabase/migrations/20261220000100_whatsapp_cloud.sql`. No borra datos. Hazlo antes de desplegar.
2. **Token.** Meta Business → Configuración → Usuarios del sistema: crea uno, asígnale la app y la cuenta de WhatsApp
   con control total, y genera un token que no caduque con `whatsapp_business_messaging` y `whatsapp_business_management`.
3. **Vercel** → Settings → Environment Variables (Production): las del bloque WhatsApp de `.env.example`, con
   `WHATSAPP_SEND_ENABLED=false`. Marca como *Sensitive* el token, el app secret y el token de verificación. Despliega.
4. **Webhook.** Meta for Developers → tu app → WhatsApp → Configuración: URL
   `https://invitacionesazahar.vercel.app/api/webhooks/whatsapp`, el mismo token de verificación, y suscribe el
   campo `messages` (trae estados y respuestas).
5. **Suscribir la app a la cuenta de WhatsApp.** Sin esto el webhook se verifica, pero no llegan eventos. En tu
   terminal, con el token en la variable `WHATSAPP_ACCESS_TOKEN` (no lo pegues en un chat):
   ```bash
   curl -X POST "https://graph.facebook.com/v27.0/2635201220320385/subscribed_apps" -H "Authorization: Bearer $WHATSAPP_ACCESS_TOKEN"
   curl "https://graph.facebook.com/v27.0/2635201220320385/subscribed_apps" -H "Authorization: Bearer $WHATSAPP_ACCESS_TOKEN"
   ```
   La primera responde `{"success":true}`; la segunda debe mostrar la app 1076991944774937.
6. **Programador** cada 5 minutos a `/api/cron/tick` con `Authorization: Bearer CRON_SECRET`:
   [`supabase/cron.sql.example`](supabase/cron.sql.example) (pg_cron + pg_net). Sin él, lo que queda en cola por el
   límite diario, lo programado y los reintentos no salen.
7. **Plantilla.** Cuando Meta la apruebe, un super admin la marca en Envíos → «Plantillas en Meta».
8. **Activar.** `WHATSAPP_SEND_ENABLED=true` y volver a desplegar. Prueba primero con un invitado que sea tu propio número.

Para detener todo: `WHATSAPP_SEND_ENABLED=false` y desplegar. Los mensajes reales pendientes esperan en la cola.

### Plantillas (WhatsApp Manager; mismo nombre, idioma y texto que la tabla `wa_templates`)

- `invitacion_boda` (Marketing, es): «Hola {{1}}, {{2}} tienen el gusto de invitarte a su boda el {{3}}. En tu invitación
  encontrarás todos los detalles y podrás confirmar tu asistencia.» Botón URL dinámico `https://invitacionesazahar.vercel.app/{{1}}`;
  se envía `i/<token>`.
- `recordatorio_rsvp`: «Hola {{1}}, {{2}} esperan tu respuesta antes del {{3}}. Confirma aquí: {{4}}». Los recordatorios
  están apagados hasta marcarla como aprobada.
- `mensaje_personalizado`: ver la migración 1200.

### Reglas que garantiza la base (con pruebas)

- Solo se escribe a quien tiene la aceptación registrada; al cambiar el teléfono hay que registrarla de nuevo.
- **BAJA** bloquea el número en todas las bodas y cancela lo que esté en cola. Para revertirla, solo si la persona lo pide,
  borra su fila de `wa_opt_outs` y vacía `opted_out_at` en sus filas de `guest_groups`.
- Una sola invitación vigente por invitado; repetir el clic no crea otro envío.
- El límite diario cuenta 24 horas móviles y suma todas las bodas.
- Solo se reintentan los errores temporales. Si Meta no respondió, queda «sin confirmar» hasta que alguien lo revise.
- Los estados repetidos o desordenados no hacen retroceder un mensaje. Las respuestas nunca cambian la asistencia.

## Tiempo real del panel

Con Supabase, el panel de la pareja escucha **Supabase Realtime** (cambios en RSVP, aperturas, solicitudes;
respeta RLS). En local, consulta `/api/bodas/<id>/version` cada 1,5 s. En ambos casos el panel se refresca
solo (criterio: una confirmación aparece en menos de 3 s).

## Arquitectura de datos (resumen)

El servidor habla SQL directo con Postgres (`src/lib/db`): `withUser(id, …)` ejecuta cada operación como
`authenticated` con los claims del usuario, así que **la RLS decide** igual que vía la API de Supabase.
En producción usa `DATABASE_URL` (pooler de Supabase); en local, PGlite. El invitado (sin cuenta) solo usa
las funciones `get_invitation`, `submit_rsvp` y `record_invitation_view`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local |
| `npm test` | Pruebas (unitarias + base de datos con PGlite, sin Docker ni red) |
| `npm run typecheck` | Tipos de rutas + TypeScript |
| `npm run lint` | ESLint |
| `npm run test:e2e` | E2E móvil (Playwright + Chrome): invitación, RSVP, pase, panel en tiempo real, lista final |
| `npm run dev:reset` | Borra la base local de desarrollo |
| `npm run db:bundle` | Une migraciones + seed en `supabase/setup_completo.sql` |
| `npm run seed:users` | Usuarios de prueba en Supabase Auth |

## Pruebas de base de datos

`tests/db` carga las migraciones reales en **PGlite** (Postgres compilado a WebAssembly) con una simulación mínima
de Supabase (`auth.uid()`, roles `anon`/`authenticated`, Storage). Cubren:

- Aislamiento entre bodas en todas las tablas (criterio "una pareja nunca ve datos de otra boda").
- Permisos de pareja, staff y super admin; interruptor `client_can_edit_guests` con auditoría.
- RSVP: cupos (también manipulando la petición), fecha límite, features, historial, límite de intentos.
- Que `setup_completo.sql` se ejecute completo sobre una base vacía.

## Estructura

```
src/app            rutas (admin, panel, login, auth)
src/components     ui (shadcn) y shared
src/i18n           textos de la interfaz (es)
src/lib            supabase, auth (DAL), features, phone
supabase/          migraciones, seed y setup_completo.sql
tests/db           pruebas de RLS y RPC con PGlite
scripts/           bundle de SQL y seed de usuarios
```
