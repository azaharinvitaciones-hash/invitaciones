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

- Todos los botones van a WhatsApp de ventas: define `NEXT_PUBLIC_SALES_WHATSAPP` (dígitos con código de país).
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

Sin credenciales, todo funciona con un **proveedor simulado** (no envía nada; simula entregado → leído y permite
simular mensajes entrantes en la bandeja). Para conectar WhatsApp Business (Meta):

1. En Meta for Developers: app de tipo *Business* con el producto **WhatsApp**; número de teléfono verificado.
2. Variables (`.env.local` y Vercel): `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` (token permanente de un
   usuario del sistema), `WHATSAPP_APP_SECRET` y `WHATSAPP_VERIFY_TOKEN` (inventado por ti).
3. **Webhook**: URL `https://TU-DOMINIO/api/webhooks/whatsapp`, token de verificación = `WHATSAPP_VERIFY_TOKEN`;
   suscribir el campo `messages` (trae estados y mensajes entrantes). Se rechaza todo lo que no traiga la firma.
4. **Plantillas** (WhatsApp Manager → Plantillas), categoría *Utility*, idioma español, con exactamente estos nombres
   y variables (están en la tabla `wa_templates`):
   - `invitacion_boda`: «Hola {{1}}, {{2}} tienen el gusto de invitarte a su boda. Abre tu invitación aquí: {{3}}»
   - `recordatorio_rsvp`: «Hola {{1}}, {{2}} esperan tu respuesta antes del {{3}}. Confirma aquí: {{4}}»
5. **Programador** (recordatorios y envíos programados): cada 5 minutos a `/api/cron/tick` con
   `Authorization: Bearer CRON_SECRET`. Con Supabase: [`supabase/cron.sql.example`](supabase/cron.sql.example)
   (pg_cron + pg_net). En local: botón «Ejecutar ahora» en Recordatorios.

Reglas que garantiza la base (con pruebas): recordatorios solo a pendientes, dentro del horario permitido en la zona
del invitado, nunca dos veces por la misma regla, con reintentos limitados; la palabra **BAJA** da de baja al invitado.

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
