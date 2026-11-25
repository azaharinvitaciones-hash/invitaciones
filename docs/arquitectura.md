# Arquitectura — Plataforma de invitaciones de boda (borrador para aprobación)

Estado: **propuesta**. No se ha escrito código. Las decisiones marcadas con ⚠️ necesitan tu confirmación (resumen en §8).

---

## 1. Arquitectura general

```
                ┌──────────────────────────── Vercel ────────────────────────────┐
Invitado ──────▶│ /i/[token]  (RSC + ISR por boda, sin cuenta)                   │
Pareja  ───────▶│ /panel/...  (Supabase Auth, Realtime en el navegador)          │
Admin/Staff ───▶│ /admin/...  (Supabase Auth)                                    │
Personal salón ▶│ /checkin/[codigo] (PIN → cookie firmada de corta duración)    │
Meta WhatsApp ─▶│ /api/webhooks/whatsapp (firma X-Hub-Signature-256)             │
pg_cron ───────▶│ /api/cron/* (secreto compartido)                               │
                └──────────────┬─────────────────────────────────────────────────┘
                               │ supabase-js (anon + JWT del usuario)  /  service role solo en servidor
                ┌──────────────▼─────────────── Supabase ────────────────────────┐
                │ Postgres + RLS · Auth (magic link) · Realtime · Storage · pg_cron│
                └─────────────────────────────────────────────────────────────────┘
                               │
                       WhatsApp Cloud API (Meta) · Resend (SMTP de Auth y correos)
```

**Principios**

1. **Un solo proyecto Next.js** (App Router, TS estricto) con grupos de rutas: `(marketing)`, `(invitacion)`, `(panel)`, `(admin)`. Sin monorepo: no aporta nada con un solo equipo.
2. **La seguridad vive en Postgres.** Usuarios con sesión (admin, staff, pareja) consultan con su JWT y RLS decide. El invitado **no** tiene sesión: todo lo que hace pasa por funciones `SECURITY DEFINER` que reciben el token (`get_invitation(token)`, `submit_rsvp(token, payload)`), validan y devuelven solo los campos permitidos. Las tablas de invitados no tienen ninguna política para `anon`.
2b. **Acceso a datos desde el servidor (desde la Fase 3)**: SQL directo con `withUser(userId, fn)` (`src/lib/db`), que fija
   `role authenticated` + claims del usuario en la transacción. La RLS aplica igual que en la API de Supabase.
   Producción: `DATABASE_URL` (Supavisor, modo transacción). Desarrollo y pruebas: PGlite con las mismas migraciones.
   El cliente de Supabase solo se usa para Auth, Storage (subidas firmadas) y Realtime.
3. **Reglas de negocio críticas duplicadas en la base**: cupos (`CHECK` + trigger), fecha límite, features del paquete (`has_feature(wedding_id, 'clave')`), idempotencia de recordatorios (índice único). La UI y Zod validan para dar buenos mensajes, la base garantiza.
4. **Features como datos**: `plans.features` + `addons.features_patch` + `weddings.feature_overrides` → `weddings.features` (calculado por trigger). Un helper `requireFeature()` en servidor y `<FeatureGate>` en UI (muestra bloqueado + upsell, nunca oculta).
5. **Proveedor de mensajería abstraído** (`MessagingProvider`): implementación Meta Cloud API + implementación `mock` para desarrollo y pruebas. Así las fases 1–4 no dependen de tener WhatsApp aprobado.
6. **Textos centralizados** con `next-intl` (`messages/es.json`; listo para `en`). El contenido de cada invitación se guarda por idioma dentro del JSON de contenido.

**Librerías clave**: shadcn/ui, Framer Motion (con `LazyMotion` para no inflar la invitación), Zod, React Hook Form, `libphonenumber-js` (E.164), `exceljs` (import/export xlsx), `papaparse` (CSV), `@react-pdf/renderer` (PDF), `qrcode` (generar), `qr-scanner` (leer, con `BarcodeDetector` nativo si existe), `date-fns-tz`, `ics`, `jszip` (álbum). Pruebas: Vitest (unitarias + RLS contra base de pruebas) y Playwright (E2E móvil).

**Jobs**: `pg_cron` en Supabase llama cada 5 min a `/api/cron/tick` (vía `pg_net`) con un secreto. Lo prefiero a Vercel Cron porque el plan Hobby de Vercel solo permite cron diario. El tick hace tres cosas: (a) planifica recordatorios → inserta en `reminder_jobs` con índice único `(rule_id, group_id)`; (b) despacha la cola con `FOR UPDATE SKIP LOCKED` respetando la ventana horaria; (c) caduca demos y bodas vencidas.

**Rendimiento de la invitación**: la página se sirve como RSC con datos de la boda cacheados (revalidación por etiqueta al editar contenido); la parte personalizada por grupo es mínima. Imágenes con `next/image` (AVIF/WebP), fuentes con `next/font` (solo 2 familias por plantilla), música con `preload="none"` y se carga al abrir el sobre. Objetivo: JS inicial < 120 KB gz.

---

## 2. Esquema de base de datos

Convenciones: `uuid` como PK (`gen_random_uuid()`), `created_at/updated_at`, `wedding_id` desnormalizado en toda tabla hija para que las políticas RLS sean una sola comparación indexada. Nombres de tablas y columnas en inglés; valores de enums en español donde el negocio los nombra así.

### 2.1 Enums

```sql
app_role          : super_admin | staff | client
wedding_status    : demo | pagada | en_diseno | en_revision | aprobada | enviada | evento_pasado | archivada
event_type        : boda | quince
rsvp_status       : pendiente | confirmado | rechazado
message_direction : saliente | entrante
message_status    : en_cola | enviado | entregado | leido | fallido | recibido
message_channel   : whatsapp_api | wa_me_manual
job_status        : programado | enviando | enviado | omitido | fallido
change_req_type   : diseno | agregar_invitados | quitar_invitados | corregir_datos | otro
change_req_status : abierta | en_progreso | resuelta | rechazada
payment_status    : pendiente | parcial | pagado | reembolsado
```

### 2.2 Tablas

**Identidad y acceso**

| Tabla | Columnas principales | Notas |
|---|---|---|
| `organizations` | id, name, slug, settings jsonb | ⚠️ Una sola fila (nosotros) al inicio; el campo existe para marca blanca futura. |
| `profiles` | id (= auth.users.id), organization_id, role `app_role`, full_name, phone, is_active | Rol global. Una pareja es `client`. |
| `wedding_members` | wedding_id, user_id, member_role (`client` \| `staff`), invited_at, accepted_at | Pareja (máx. 2, trigger) y staff asignado. |

**Catálogo comercial**

| Tabla | Columnas principales | Notas |
|---|---|---|
| `plans` | id, code (`esencial`, `control_total`, `concierge`), name, price_usd, features jsonb, is_active, sort | Editables desde admin. |
| `addons` | id, code (`express`, `album_qr`, `save_the_date`, `segundo_idioma`, `video_vertical`), name, price_usd, features_patch jsonb, is_active | |
| `templates` | id, code (= carpeta de componentes), name, event_type, preview_image, palettes jsonb, fonts jsonb, default_content jsonb, is_active | El diseño es código; el admin registra, previsualiza, activa y define paletas/tipografías permitidas. |
| `country_settings` | country_code (PK), currency, privacy_notice_md, default_timezone, phone_prefix, payment_methods jsonb | Aviso de privacidad configurable por país (CO: Ley 1581). |

Ejemplo de `features`:
```json
{ "named_passes": true, "qr_checkin": true, "wa_reminders": true, "menu_allergies": true,
  "export_level": "completa", "gallery": true, "save_the_date": true, "tables": false,
  "itinerary": false, "photo_album": false, "wa_inbox": false, "second_language": false,
  "design_rounds": 2, "express": false, "online_months": 6, "max_client_users": 2 }
```

**Boda**

| Tabla | Columnas principales |
|---|---|
| `weddings` | id, organization_id, slug (único), event_type, status, is_demo, demo_expires_at, couple_names (jsonb: `{a, b}`), display_title, event_at timestamptz, timezone, country_code, languages text[], default_language, template_id, palette_key, content jsonb (por idioma), plan_id, feature_overrides jsonb, **features jsonb (calculado)**, client_can_edit_guests bool default false, rsvp_deadline timestamptz, online_until timestamptz, closed_at, couple_contact_phone, checkin_code (corto, único), checkin_pin_hash, reminder_window (jsonb: `{from:"09:00", to:"20:00"}`), responsible_staff_id, created_by |
| `wedding_addons` | wedding_id, addon_id, price_usd_snapshot |
| `wedding_payments` | id, wedding_id, amount_usd, amount_local, currency, method, reference, status `payment_status`, paid_at, notes | Ingresos registrados (manual). |
| `venues` | id, wedding_id, kind (`ceremonia` \| `recepcion` \| `otro`), name, address, lat, lng, maps_url, waze_url, starts_at, notes |

`content` (por idioma) guarda: textos de portada, historia, itinerario, dress code, regalos (enlaces y datos bancarios), FAQ, galería (rutas de Storage), música, textos del pase. Validado con un esquema Zod por plantilla.

**Invitados**

| Tabla | Columnas principales | Notas |
|---|---|---|
| `guest_groups` | id, wedding_id, display_name ("Familia Pérez"), **token** (≥128 bits, base64url, único), **pass_code** (≥128 bits, distinto al token, va en el QR), phone_e164, email, seats_allocated int > 0, tags text[], table_id, language, internal_notes, opted_out_at, invitation_sent_at, first_opened_at, source (`import` \| `manual` \| `client`) | Unidad de invitación. Token y pass_code separados: compartir el QR no da acceso a editar el RSVP. |
| `guests` | id, group_id, wedding_id, full_name nullable, is_primary, is_child, menu_choice, allergies, attending bool nullable, sort | Personas nominales. Si el grupo solo trae cupos, el RSVP las crea. |
| `rsvps` | group_id (PK, 1:1), wedding_id, status `rsvp_status`, attending_count, message_to_couple, responded_at, updated_at, locked_at | Estado actual. Trigger: `attending_count <= seats_allocated`. |
| `rsvp_history` | id, group_id, wedding_id, snapshot jsonb, changed_by (`guest` \| user_id), ip_hash, created_at | Historial de cambios. |
| `tables` | id, wedding_id, name, capacity, sort | Concierge. |
| `invitation_views` | id, group_id, wedding_id, viewed_at, user_agent_class, country | Aperturas (deduplicadas por sesión). |

**Mensajería**

| Tabla | Columnas principales | Notas |
|---|---|---|
| `wa_templates` | id, name (nombre aprobado en Meta), language, purpose (`invitacion` \| `recordatorio` \| `pase` \| `save_the_date`), body_preview, variables jsonb, is_active | Plantillas de Meta registradas. |
| `messages` | id, wedding_id, group_id nullable, direction, channel, status, wa_message_id (único), template_id, body, payload jsonb, error_code, error_detail, scheduled_for, sent_at, delivered_at, read_at, created_by, reminder_job_id | Saliente y entrante. |
| `send_batches` | id, wedding_id, template_id, filter jsonb, scheduled_for, status, totals jsonb, created_by | Envío masivo/programado. |
| `reminder_rules` | id, wedding_id, days_before_deadline int, template_id, max_attempts, is_active | Ej.: 7 y 3 días. |
| `reminder_jobs` | id, rule_id, group_id, wedding_id, run_after timestamptz, status `job_status`, attempts, last_error, message_id | **UNIQUE(rule_id, group_id)** = nunca dos veces por la misma regla. Antes de enviar se re-verifica: sigue `pendiente`, no `opted_out`, dentro de ventana horaria en la zona del invitado (zona del país del teléfono, fallback zona de la boda). |
| `quick_replies` | id, organization_id, wedding_id nullable, title, body | Bandeja Concierge. |
| `inbox_threads` | id, wedding_id, group_id nullable, phone_e164, last_message_at, unread_count, assigned_to, status | Agrupa entrantes. |

**Operación**

| Tabla | Columnas principales |
|---|---|
| `change_requests` | id, wedding_id, group_id nullable, type, status, title, body, requested_by, assigned_to, counts_as_design_round bool, resolved_at |
| `design_approvals` | id, wedding_id, version int, approved_by, approved_at, comment |
| `photos` | id, wedding_id, storage_path, uploaded_by_group_id nullable, uploader_name, kind (`galeria` \| `album_invitados`), is_hidden, created_at |
| `checkins` | id, wedding_id, group_id, people_count, checked_in_at, device_label | Varios check-ins por grupo permitidos (llegan por partes). |
| `rate_limits` | key, window_start, count | Limitación en Postgres (RSVP, PIN, subida de fotos); sin servicio extra. |
| `audit_log` | id, wedding_id nullable, actor_type (`user` \| `guest` \| `system` \| `webhook`), actor_id, action, entity, entity_id, before jsonb, after jsonb, created_at | Escrito por triggers genéricos sobre las tablas sensibles. |

### 2.3 Funciones y políticas clave

- `is_super_admin()`, `is_staff_of(wedding_id)`, `is_client_of(wedding_id)`, `can_read_wedding(wedding_id)`, `has_feature(wedding_id, key)` — `STABLE SECURITY DEFINER`, usadas por todas las políticas.
- Política tipo para tablas hijas: `SELECT using (can_read_wedding(wedding_id))`.
- Escritura de invitados por la pareja: `using (is_client_of(wedding_id) and (select client_can_edit_guests from weddings ...))` + auditoría por trigger.
- Staff no ve `wedding_payments`, `plans.price_usd` editable, ni `country_settings` (solo super_admin escribe).
- `get_invitation(token)` y `submit_rsvp(token, payload jsonb)`: únicas puertas del invitado. `submit_rsvp` bloquea la fila del grupo (`FOR UPDATE`), valida cupos, fecha límite, features (menú/alergias), rate limit, escribe `rsvps` + `guests` + `rsvp_history` en una transacción.
- Realtime: publicación de `rsvps`, `guest_groups`, `invitation_views`, `checkins`, `messages`; el cliente se suscribe filtrando por `wedding_id` y RLS se aplica a Realtime.

---

## 3. Mapa de rutas

### Público
| Ruta | Qué es |
|---|---|
| `/` | Landing comercial (fase 7) |
| `/i/[token]` | Invitación personalizada (sobre, secciones, RSVP) |
| `/i/[token]/pase` | Pase digital con QR |
| `/i/[token]/calendario.ics` | Descarga .ics |
| `/i/[token]/opengraph-image` | Imagen OG (foto + nombres) |
| `/i/[token]/fotos` | Subir fotos al álbum (si aplica) |
| `/album/[codigo]` | Destino del QR impreso del álbum: identifica la boda y pide nombre |
| `/checkin/[codigo]` | Check-in con PIN para el personal del salón |
| `/privacidad/[pais]` | Aviso de privacidad por país |
| `/login`, `/auth/callback` | Enlace mágico |

Demos: usan la misma ruta `/i/[token]` con un grupo de ejemplo; la boda tiene `is_demo=true` → marca de agua y caducidad.

### Pareja (`/panel`)
| Ruta | Pantalla |
|---|---|
| `/panel` | Redirige a su boda (o selector si tiene más de una) |
| `/panel/[slug]` | Resumen en tiempo real |
| `/panel/[slug]/invitados` | Lista con búsqueda y filtros |
| `/panel/[slug]/invitados/[grupoId]` | Detalle del grupo + "Solicitar cambio" |
| `/panel/[slug]/mensajes` | Muro de felicitaciones |
| `/panel/[slug]/lista-final` | Vista + descarga Excel/PDF para el salón |
| `/panel/[slug]/invitacion` | Vista previa, estado del proyecto, aprobar diseño |
| `/panel/[slug]/solicitudes` | Mis solicitudes de cambio |
| `/panel/[slug]/album` | Fotos de invitados + .zip |
| `/panel/[slug]/mesas` | Mesas (solo lectura, Concierge) |

### Admin / Staff (`/admin`)
| Ruta | Pantalla |
|---|---|
| `/admin` | Métricas globales |
| `/admin/bodas` | Listado con filtros |
| `/admin/bodas/nueva` | Asistente por pasos |
| `/admin/bodas/[id]` | Resumen de la boda |
| `/admin/bodas/[id]/contenido` | Editor con vista previa móvil |
| `/admin/bodas/[id]/invitados` | Lista, alta manual, edición masiva |
| `/admin/bodas/[id]/invitados/importar` | Importación CSV/Excel |
| `/admin/bodas/[id]/envios` | Envíos, programación, estado, wa.me |
| `/admin/bodas/[id]/recordatorios` | Reglas y cola |
| `/admin/bodas/[id]/bandeja` | Bandeja WhatsApp (Concierge) |
| `/admin/bodas/[id]/mesas` | Mesas |
| `/admin/bodas/[id]/solicitudes` | Tickets de la boda |
| `/admin/bodas/[id]/checkin` | PIN y en vivo del check-in |
| `/admin/bodas/[id]/ajustes` | Paquete, add-ons, features, miembros, permisos, pago, privacidad |
| `/admin/bodas/[id]/auditoria` | Auditoría de la boda |
| `/admin/demos` | Generador de demo (3 campos) + listado |
| `/admin/solicitudes` | Todas las solicitudes |
| `/admin/plantillas` | Catálogo |
| `/admin/planes` | Paquetes, precios, add-ons *(solo super admin)* |
| `/admin/equipo` | Staff *(solo super admin)* |
| `/admin/whatsapp` | Plantillas de Meta, respuestas rápidas |
| `/admin/paises` | Configuración por país *(solo super admin)* |
| `/admin/auditoria` | Auditoría global *(solo super admin)* |

### API (route handlers)
`/api/webhooks/whatsapp` (GET verificación, POST eventos) · `/api/cron/tick` · `/api/export/[weddingId]/salon.(xlsx|pdf)` · `/api/album/[weddingId]/zip` · `/api/import/preview` · `/api/checkin/scan`. El resto son Server Actions.

---

## 4. Lista de pantallas (resumen por módulo)

- **Invitación (C):** sobre animado · portada · cuenta regresiva · historia · ceremonia/recepción · itinerario · dress code · galería · regalos · FAQ · calendario · RSVP (paso 1 sí/no, paso 2 personas y nombres, paso 3 menú/alergias, paso 4 mensaje) · agradecimiento + pase QR · solo lectura tras fecha límite · página de cierre (vencida) · demo con marca de agua · token inválido.
- **Pareja (B):** login · resumen · invitados · detalle de grupo · solicitar cambio (modal) · muro de mensajes · lista final · invitación/aprobación · solicitudes · álbum · mesas · estado bloqueado + upsell.
- **Admin (A):** métricas · bodas · asistente nueva boda (7 pasos) · resumen boda · editor de contenido · invitados · importación (subir → mapear → validar → confirmar) · envíos · recordatorios · bandeja · mesas · solicitudes · check-in · ajustes · auditoría · demos · plantillas · planes · equipo · WhatsApp · países.
- **Check-in:** PIN · escáner · resultado (grupo, cupos, mesa, ya registrado) · búsqueda manual por nombre.

---

## 5. Estructura de carpetas

```
src/
  app/(marketing) (invitacion)/i/[token] (panel)/panel (admin)/admin checkin/ api/
  components/ui (shadcn) · components/shared · components/panel · components/admin
  invitation/templates/<code>/        ← cada plantilla: secciones + tema + schema
  invitation/sections/                ← secciones base reutilizables
  lib/supabase/{server,browser,admin}.ts
  lib/features.ts · lib/auth.ts · lib/phone.ts · lib/tokens.ts · lib/tz.ts
  lib/messaging/{provider.ts,meta.ts,mock.ts}
  lib/export/{salon-xlsx.ts,salon-pdf.tsx}
  lib/import/{parse.ts,validate.ts}
  schemas/ (Zod)
  messages/es.json
supabase/migrations/ · supabase/seed.sql · supabase/tests/
tests/unit · tests/rls · tests/e2e
```

---

## 6. Pruebas previstas

- **RLS** (Vitest contra la base de pruebas, con usuarios reales de Auth): pareja A no lee nada de la boda B en ninguna tabla; staff no asignado no ve; anon no lee tablas de invitados; pareja no escribe invitados salvo con el interruptor.
- **RSVP**: exceder cupos vía RPC directo → rechazo; tras fecha límite → solo lectura; menú sin feature → ignorado/rechazado; rate limit.
- **Importación**: teléfonos a E.164 por país, duplicados, cupos vacíos, informe por fila.
- **Recordatorios**: no a quien respondió, no fuera de ventana horaria, no dos veces por regla, respeta baja y máximo de intentos.
- **Exportación**: totales del Excel = totales del panel.
- **E2E móvil**: abrir invitación → confirmar con 3 acompañantes → aparece en el panel sin recargar.
- **Lighthouse CI** sobre `/i/[token]` de la boda de prueba.

---

## 7. Plan de la Fase 1 (Fundación)

1. Proyecto Next.js + TS estricto + Tailwind + shadcn/ui + ESLint/Prettier + Vitest + Playwright.
2. Conexión a Supabase, clientes server/browser/admin, middleware de sesión.
3. Migraciones: todos los enums y tablas del §2 (aunque algunas se usen en fases posteriores), funciones de permisos, RLS, triggers de features, cupos y auditoría.
4. Auth con enlace mágico, perfiles, roles, guardas de ruta `/admin` y `/panel`.
5. Seed: planes y add-ons con los precios del documento, 8 plantillas registradas (sin diseño aún), 1 super admin, 1 staff, 2 usuarios pareja, **1 boda demo con 40 grupos** (estados de RSVP variados), una segunda boda para probar aislamiento.
6. Pruebas automatizadas de RLS.
7. `.env.example` documentado.

---

## 8. Decisiones tomadas (24-nov-2026)

| # | Tema | Decisión |
|---|---|---|
| 1 | Supabase | El proyecto lo crea el cliente y ejecuta `supabase/setup_completo.sql` en el SQL Editor. Pruebas de RLS locales con PGlite (no hay Docker). |
| 2 | `organizations` | Solo nosotros vendemos el servicio. Una fila; la columna queda para el futuro. |
| 3 | Pagos | **Whop** para pagos internacionales. `wedding_payments` tiene `provider` y `external_id`; `plans`/`addons` tienen `whop_product_id`. Webhook de Whop en una fase posterior. |
| 4 | Plantillas | Cada diseño se programa. **6 de boda bien llamativas para mostrar en la landing** (`templates.show_on_landing`). |
| 5 | Correo | Resend como SMTP de Supabase Auth. |
| 6 | Marca y dominio | Aún no; nombre provisional "Invitaciones" en `src/i18n/es.ts`. |
| 7 | WhatsApp | Aún no hay WABA. Proveedor `mock` hasta la fase 5. |
| 8 | Zona horaria del invitado | Se acuerda con la pareja en la reunión: zona de la boda por defecto, con `guest_groups.timezone` opcional por grupo. |
| 9 | Check-in por partes | Sí; `checkins` admite varias llegadas por grupo sin superar los cupos. |
| 10 | Gestor de paquetes | npm. |
