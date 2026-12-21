-- =============================================================================
-- Seed · catálogo + datos de prueba
-- Ejecutar después de las migraciones. Es idempotente para el catálogo;
-- las bodas de prueba se recrean (se borran y se vuelven a insertar).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Organización (una sola: nosotros)
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, slug)
values ('00000000-0000-4000-8000-000000000001', 'Invitaciones', 'principal')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Países. Textos de privacidad BASE: revisarlos con un abogado antes de producción.
-- ---------------------------------------------------------------------------
insert into public.country_settings (country_code, name, currency, default_timezone, phone_prefix, privacy_notice_md, payment_methods)
values
  ('CO', 'Colombia', 'COP', 'America/Bogota', '+57',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones. Tratamiento conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013. Puedes conocer, actualizar, rectificar o pedir la supresión de tus datos escribiendo a los anfitriones o a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "PSE", "Nequi", "Transferencia"]'),
  ('MX', 'México', 'MXN', 'America/Mexico_City', '+52',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares. Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "OXXO", "SPEI"]'),
  ('EC', 'Ecuador', 'USD', 'America/Guayaquil', '+593',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley Orgánica de Protección de Datos Personales. Puedes solicitar acceso, rectificación o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('GT', 'Guatemala', 'GTQ', 'America/Guatemala', '+502',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones. Puedes solicitar su corrección o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('CL', 'Chile', 'CLP', 'America/Santiago', '+56',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la legislación chilena de protección de datos personales. Puedes solicitar acceso, rectificación o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('PE', 'Perú', 'PEN', 'America/Lima', '+51',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley 29733 de Protección de Datos Personales. Puedes ejercer tus derechos escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Yape", "Transferencia"]'),
  ('AR', 'Argentina', 'ARS', 'America/Argentina/Buenos_Aires', '+54',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones, conforme a la Ley 25.326 de Protección de Datos Personales. Puedes ejercer tus derechos escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)", "Transferencia"]'),
  ('US', 'Estados Unidos', 'USD', 'America/New_York', '+1',
   'Tus datos (nombre, teléfono y respuesta) se usan únicamente para organizar este evento y se comparten solo con los anfitriones. Puedes solicitar su corrección o eliminación escribiendo a nuestro canal de soporte.',
   '["Tarjeta (Whop)"]')
on conflict (country_code) do update set
  name = excluded.name, currency = excluded.currency, default_timezone = excluded.default_timezone,
  phone_prefix = excluded.phone_prefix, payment_methods = excluded.payment_methods;

-- Tipo de cambio aproximado (solo para mostrar el equivalente en la landing; editable en /admin/paises)
update public.country_settings set usd_rate = v.rate
from (values ('CO', 4000), ('MX', 18), ('EC', 1), ('GT', 7.7), ('CL', 950), ('PE', 3.7), ('AR', 1200), ('US', 1)) as v(code, rate)
where country_code = v.code and usd_rate is null;

-- ---------------------------------------------------------------------------
-- Paquetes y add-ons (precios editables luego desde /admin/planes)
-- ---------------------------------------------------------------------------
insert into public.plans (code, name, description, price_usd, sort, is_featured, features)
values
  ('esencial', 'Esencial', 'Invitación personalizada y confirmaciones en tiempo real.', 75, 1, false, '{
    "named_passes": false, "qr_checkin": false, "wa_reminders": false, "menu_allergies": false,
    "export_level": "basica", "gallery": false, "save_the_date": false, "tables": false,
    "itinerary": false, "photo_album": false, "wa_inbox": false, "second_language": false,
    "vertical_video": false, "express_delivery": false, "express_round": false,
    "design_rounds": 1, "online_months": 6, "max_client_users": 2
  }'),
  ('control_total', 'Control Total', 'Pases con nombre, QR y recordatorios automáticos por WhatsApp.', 99, 2, true, '{
    "named_passes": true, "qr_checkin": true, "wa_reminders": true, "menu_allergies": true,
    "export_level": "completa", "gallery": true, "save_the_date": true, "tables": false,
    "itinerary": false, "photo_album": false, "wa_inbox": false, "second_language": false,
    "vertical_video": false, "express_delivery": false, "express_round": false,
    "design_rounds": 2, "online_months": 6, "max_client_users": 2
  }'),
  ('concierge', 'Concierge', 'Todo resuelto: mesas, itinerario, álbum y respuestas por WhatsApp.', 179, 3, false, '{
    "named_passes": true, "qr_checkin": true, "wa_reminders": true, "menu_allergies": true,
    "export_level": "completa", "gallery": true, "save_the_date": true, "tables": true,
    "itinerary": true, "photo_album": true, "wa_inbox": true, "second_language": true,
    "vertical_video": false, "express_delivery": false, "express_round": true,
    "design_rounds": 2, "online_months": 12, "max_client_users": 2
  }')
on conflict (code) do update set
  name = excluded.name, description = excluded.description, features = excluded.features,
  sort = excluded.sort, is_featured = excluded.is_featured;

insert into public.addons (code, name, description, price_usd, sort, features_patch)
values
  ('express', 'Entrega express 24–48 h', 'Tu invitación lista en 24 a 48 horas.', 15, 1, '{"express_delivery": true}'),
  ('album_qr', 'Álbum QR de fotos', 'Tus invitados suben sus fotos escaneando un QR.', 19, 2, '{"photo_album": true}'),
  ('save_the_date', 'Save the date animado', 'Un adelanto animado para compartir antes de la invitación.', 15, 3, '{"save_the_date": true}'),
  ('segundo_idioma', 'Segundo idioma', 'Tu invitación también en otro idioma.', 15, 4, '{"second_language": true}'),
  ('video_vertical', 'Video vertical para estados', 'Video vertical listo para estados e historias.', 25, 5, '{"vertical_video": true}')
on conflict (code) do update set
  name = excluded.name, description = excluded.description, features_patch = excluded.features_patch, sort = excluded.sort;

-- ---------------------------------------------------------------------------
-- Plantillas: 6 de boda + 2 de 15 años. Se activan a medida que se programan.
-- ---------------------------------------------------------------------------
insert into public.templates (code, name, description, event_type, sort, show_on_landing, is_active, palettes, fonts)
values
  ('sobre-marfil', 'Marfil', 'Sobre lacrado, papel de algodón y caligrafía clásica.', 'boda', 1, true, true,
   '[{"key":"marfil","name":"Marfil y oro","colors":{"bg":"#F7F2EA","ink":"#2E2A24","accent":"#B08D57","muted":"#8C8273"}},
     {"key":"salvia","name":"Salvia","colors":{"bg":"#F3F4EE","ink":"#29312A","accent":"#7D8F72","muted":"#7F877C"}}]',
   '[{"key":"clasica","heading":"Cormorant Garamond","body":"Inter"}]'),
  ('jardin-botanico', 'Jardín', 'Ilustraciones botánicas en acuarela y tonos frescos.', 'boda', 2, true, true,
   '[{"key":"eucalipto","name":"Eucalipto","colors":{"bg":"#F4F6F1","ink":"#23302A","accent":"#5E7F68","muted":"#7C8B80"}},
     {"key":"rosa","name":"Rosa empolvado","colors":{"bg":"#FAF3F1","ink":"#3A2A2A","accent":"#C08A86","muted":"#8F7C7A"}}]',
   '[{"key":"botanica","heading":"Playfair Display","body":"Inter"}]'),
  ('noche-dorada', 'Noche Dorada', 'Fondo profundo, detalles dorados y gala de noche.', 'boda', 3, true, true,
   '[{"key":"azul-noche","name":"Azul noche","colors":{"bg":"#141B2D","ink":"#F3EEE4","accent":"#C9A45C","muted":"#A9A08F"}}]',
   '[{"key":"gala","heading":"Bodoni Moda","body":"Inter"}]'),
  ('terracota', 'Terracota', 'Cálida y mediterránea, para bodas en hacienda o campo.', 'boda', 4, true, true,
   '[{"key":"terracota","name":"Terracota","colors":{"bg":"#F6EFE7","ink":"#3B2A22","accent":"#B5643C","muted":"#8E7666"}}]',
   '[{"key":"hacienda","heading":"Cormorant","body":"Inter"}]'),
  ('mediterraneo', 'Mediterráneo', 'Azul y blanco, ideal para bodas en playa.', 'boda', 5, true, true,
   '[{"key":"egeo","name":"Egeo","colors":{"bg":"#F5F8FA","ink":"#1F2D3D","accent":"#2F6E9E","muted":"#6F8193"}}]',
   '[{"key":"costa","heading":"Libre Caslon Display","body":"Inter"}]'),
  ('editorial-minimal', 'Editorial', 'Minimalista tipo revista, mucho blanco y tipografía protagonista.', 'boda', 6, true, true,
   '[{"key":"blanco","name":"Blanco y negro","colors":{"bg":"#FFFFFF","ink":"#111111","accent":"#111111","muted":"#777777"}}]',
   '[{"key":"editorial","heading":"Fraunces","body":"Inter"}]'),
  ('aurora', 'Aurora', 'Brillos suaves y tonos rosados para unos 15 años.', 'quince', 7, false, false,
   '[{"key":"aurora","name":"Aurora","colors":{"bg":"#FBF1F4","ink":"#3A2433","accent":"#C76B98","muted":"#94798A"}}]',
   '[{"key":"aurora","heading":"Playfair Display","body":"Inter"}]'),
  ('gala-plata', 'Gala Plata', 'Plata y azul hielo para unos 15 años de gala.', 'quince', 8, false, false,
   '[{"key":"plata","name":"Plata","colors":{"bg":"#F2F4F7","ink":"#1D2433","accent":"#8A97AD","muted":"#7B8494"}}]',
   '[{"key":"gala","heading":"Bodoni Moda","body":"Inter"}]')
on conflict (code) do update set
  name = excluded.name, description = excluded.description, palettes = excluded.palettes,
  fonts = excluded.fonts, sort = excluded.sort, show_on_landing = excluded.show_on_landing,
  is_active = public.templates.is_active or excluded.is_active;

-- ---------------------------------------------------------------------------
-- Plantillas de WhatsApp (los nombres deben coincidir con los aprobados en Meta)
-- ---------------------------------------------------------------------------
insert into public.wa_templates (name, language, purpose, body_preview, variables, button_variable)
values
  ('invitacion_boda', 'es', 'invitacion',
   'Hola {{1}}, {{2}} tienen el gusto de invitarte a su boda el {{3}}. En tu invitación encontrarás todos los detalles y podrás confirmar tu asistencia.',
   '["nombre_grupo", "pareja", "fecha_boda"]', 'ruta_invitacion'),
  ('recordatorio_rsvp', 'es', 'recordatorio',
   'Hola {{1}}, {{2}} esperan tu respuesta antes del {{3}}. Confirma aquí: {{4}}',
   '["nombre_grupo", "pareja", "fecha_limite", "enlace"]', null),
  ('mensaje_personalizado', 'es', 'invitacion',
   E'Hola {{1}},\n\n{{2}}\n\nAbre tu invitación aquí: {{3}}\n\n¡Te esperamos!',
   '["nombre_grupo", "mensaje", "enlace"]', null)
on conflict (name, language) do nothing;

-- =============================================================================
-- Bodas de prueba (se recrean)
-- =============================================================================
delete from public.weddings where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);

-- ---------------------------------------------------------------------------
-- Boda A · Valentina & Andrés (Colombia, Control Total, enviada, 40 grupos)
-- ---------------------------------------------------------------------------
insert into public.weddings (
  id, slug, event_type, status, partner_1_name, partner_2_name, display_title,
  event_at, timezone, country_code, template_id, palette_key, font_key, plan_id,
  rsvp_deadline, online_until, couple_contact_phone, content
)
values (
  '11111111-1111-4111-8111-111111111111', 'valentina-y-andres', 'boda', 'enviada',
  'Valentina', 'Andrés', 'Valentina & Andrés',
  '2027-04-24 21:00:00+00', 'America/Bogota', 'CO',
  (select id from public.templates where code = 'sobre-marfil'), 'marfil', 'clasica',
  (select id from public.plans where code = 'control_total'),
  '2027-04-01 04:59:00+00', '2027-10-24 00:00:00+00', '+573005550000',
  '{
    "es": {
      "hero": { "kicker": "Nos casamos", "title": "Valentina & Andrés", "subtitle": "Y queremos que estés con nosotros", "photo": "/demo/parejas/tuxedo.jpg" },
      "story": { "title": "Nuestra historia", "body": "Nos conocimos en un café de Usaquén un martes cualquiera. Siete años, dos mudanzas y un perro después, decidimos que queríamos celebrar con las personas que más queremos.", "photo": "/demo/parejas/gris.jpg" },
      "dress_code": { "title": "Código de vestimenta", "body": "Formal. Evita el blanco, por favor." },
      "gifts": {
        "title": "Mesa de regalos",
        "body": "Tu presencia es nuestro mejor regalo. Si deseas tener un detalle con nosotros:",
        "links": [{ "label": "Lista en Falabella", "url": "https://www.falabella.com.co" }],
        "bank": { "bank": "Bancolombia", "account_type": "Ahorros", "number": "000-000000-00", "holder": "Valentina Ríos" }
      },
      "faq": [
        { "q": "¿Puedo llevar a mis hijos?", "a": "Amamos a los niños, pero esta será una celebración solo para adultos, salvo los cupos indicados en tu invitación." },
        { "q": "¿Hay parqueadero?", "a": "Sí, la hacienda tiene parqueadero sin costo." }
      ],
      "menu_options": ["Res", "Pescado", "Vegetariano", "Infantil"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Pista de demostración" }
    }
  }'
);

insert into public.venues (wedding_id, kind, name, address, lat, lng, maps_url, waze_url, starts_at, sort)
values
  ('11111111-1111-4111-8111-111111111111', 'ceremonia', 'Parroquia Santa Bárbara de Usaquén',
   'Cra. 6a #119b-52, Bogotá', 4.6946, -74.0306,
   'https://maps.google.com/?q=4.6946,-74.0306', 'https://waze.com/ul?ll=4.6946,-74.0306&navigate=yes',
   '2027-04-24 21:00:00+00', 1),
  ('11111111-1111-4111-8111-111111111111', 'recepcion', 'Hacienda Los Arrayanes',
   'Km 3 vía Chía–Cajicá', 4.8771, -74.0371,
   'https://maps.google.com/?q=4.8771,-74.0371', 'https://waze.com/ul?ll=4.8771,-74.0371&navigate=yes',
   '2027-04-24 23:00:00+00', 2);

insert into public.reminder_rules (wedding_id, days_before_deadline, template_id, max_attempts)
values
  ('11111111-1111-4111-8111-111111111111', 7, (select id from public.wa_templates where name = 'recordatorio_rsvp'), 1),
  ('11111111-1111-4111-8111-111111111111', 3, (select id from public.wa_templates where name = 'recordatorio_rsvp'), 1);

-- 40 grupos: (orden, nombre, cupos, etiquetas, estado, personas, menús, alergia, mensaje, abierta)
do $$
declare
  wid constant uuid := '11111111-1111-4111-8111-111111111111';
  rec record;
  gid uuid;
  i int;
  tpl uuid := (select id from public.wa_templates where name = 'invitacion_boda');
begin
  perform set_config('app.actor_type', 'system', true);

  for rec in
    select * from (values
      ( 1, 'Familia Ríos Martínez',     4, array['novia','familia'],  'confirmado', array['Jorge Ríos','Claudia Martínez','Sara Ríos','Tomás Ríos'], array['Res','Pescado','Vegetariano','Infantil'], 'Tomás: maní', '¡Los amamos! Qué emoción verlos casarse.', true),
      ( 2, 'Familia Gómez Duarte',      4, array['novio','familia'],  'confirmado', array['Hernán Gómez','Lucía Duarte','Felipe Gómez'], array['Res','Res','Pescado'], null, 'Felicidades, hijo. Estamos orgullosos.', true),
      ( 3, 'Abuela Teresa',             1, array['novia','familia'],  'confirmado', array['Teresa Martínez'], array['Pescado'], 'Lactosa', 'Mis niños hermosos, Dios los bendiga.', true),
      ( 4, 'Tíos Carlos y Marta',       2, array['novia','familia'],  'confirmado', array['Carlos Ríos','Marta Lozano'], array['Res','Vegetariano'], null, null, true),
      ( 5, 'Familia Pérez',             4, array['novio','familia'],  'pendiente',  null, null, null, null, true),
      ( 6, 'Familia Restrepo',          3, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      ( 7, 'Daniela Castro',            2, array['novia','amigos'],   'confirmado', array['Daniela Castro','Juan Pablo Herrera'], array['Vegetariano','Res'], 'Daniela: gluten', '¡Por fin! Lloraré en la ceremonia, avisados.', true),
      ( 8, 'Camilo Vargas',             1, array['novio','amigos'],   'confirmado', array['Camilo Vargas'], array['Res'], null, 'Hermano, nos vemos en la pista.', true),
      ( 9, 'Laura y Sebastián',         2, array['novia','amigos'],   'rechazado',  null, null, null, 'Estaremos de viaje, los celebramos a la distancia.', true),
      (10, 'Mariana Ospina',            2, array['novia','trabajo'],  'pendiente',  null, null, null, null, true),
      (11, 'Equipo Diseño Valen',       5, array['novia','trabajo'],  'confirmado', array['Paula Méndez','Andrea Silva','Nicolás Ruiz','Catalina León'], array['Pescado','Vegetariano','Res','Res'], 'Andrea: mariscos', '¡Que viva el amor y la oficina!', true),
      (12, 'Familia Herrera Pinto',     4, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      (13, 'Santiago Medina',           2, array['novio','amigos'],   'confirmado', array['Santiago Medina','Valeria Rojas'], array['Res','Pescado'], null, null, true),
      (14, 'Familia Londoño',           3, array['novia','familia'],  'rechazado',  null, null, null, 'Con mucho cariño, no podremos acompañarlos.', true),
      (15, 'Prima Juliana',             2, array['novia','familia'],  'confirmado', array['Juliana Ríos','Martín Acosta'], array['Vegetariano','Vegetariano'], null, '¡Prima! Estoy feliz por ustedes.', true),
      (16, 'Tío Álvaro',                1, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      (17, 'Familia Cárdenas',          4, array['novio','amigos'],   'confirmado', array['Ricardo Cárdenas','Diana Mejía','Emilia Cárdenas'], array['Res','Pescado','Infantil'], 'Emilia: huevo', null, true),
      (18, 'Natalia Suárez',            1, array['novia','amigos'],   'pendiente',  null, null, null, null, true),
      (19, 'Equipo Andrés (Banco)',     4, array['novio','trabajo'],  'confirmado', array['Mauricio Torres','Esteban Gil'], array['Res','Res'], null, 'Los esperamos de vuelta del viaje con fotos.', true),
      (20, 'Familia Arango',            4, array['novia','familia'],  'pendiente',  null, null, null, null, false),
      (21, 'Gabriel y Sofía',           2, array['novio','amigos'],   'confirmado', array['Gabriel Uribe','Sofía Lara'], array['Pescado','Vegetariano'], 'Sofía: vegana', null, true),
      (22, 'Madrina Rocío',             2, array['novia','familia'],  'confirmado', array['Rocío Martínez','Ernesto Vélez'], array['Res','Pescado'], null, 'Mi ahijada linda, aquí estaré.', true),
      (23, 'Familia Quintero',          5, array['novio','familia'],  'pendiente',  null, null, null, null, true),
      (24, 'Isabel Moreno',             1, array['novia','trabajo'],  'rechazado',  null, null, null, null, false),
      (25, 'Alejandro Pardo',           2, array['novio','amigos'],   'pendiente',  null, null, null, null, false),
      (26, 'Familia Salazar',           3, array['novia','amigos'],   'confirmado', array['Óscar Salazar','Liliana Correa','Mateo Salazar'], array['Res','Res','Infantil'], null, null, true),
      (27, 'Carolina Beltrán',          2, array['novia','amigos'],   'pendiente',  null, null, null, null, true),
      (28, 'Familia Gómez Ruiz',        4, array['novio','familia'],  'confirmado', array['Alberto Gómez','Beatriz Ruiz','Simón Gómez','Lucas Gómez'], array['Res','Vegetariano','Infantil','Infantil'], null, '¡Primo, qué alegría!', true),
      (29, 'Pedro Navarro',             1, array['novio','trabajo'],  'pendiente',  null, null, null, null, false),
      (30, 'Familia Ortiz',             4, array['novia','familia'],  'pendiente',  null, null, null, null, true),
      (31, 'Andrea y Felipe',           2, array['novia','amigos'],   'confirmado', array['Andrea Lozada','Felipe Ramírez'], array['Pescado','Res'], null, null, true),
      (32, 'Familia Muñoz',             3, array['novio','amigos'],   'rechazado',  null, null, null, 'Les deseamos lo mejor.', true),
      (33, 'Profesora Elena',           1, array['novia'],            'pendiente',  null, null, null, null, false),
      (34, 'Familia Rincón',            4, array['novio','familia'],  'pendiente',  null, null, null, null, false),
      (35, 'Tatiana Rojas',             2, array['novia','trabajo'],  'confirmado', array['Tatiana Rojas','Luis Fernando Peña'], array['Vegetariano','Res'], 'Tatiana: frutos secos', 'Qué lindo verlos tan felices.', true),
      (36, 'David Hoyos',               1, array['novio','amigos'],   'pendiente',  null, null, null, null, true),
      (37, 'Familia Cortés (Miami)',    4, array['novio','familia'],  'confirmado', array['Mario Cortés','Ana Cortés','Lía Cortés'], array['Res','Pescado','Infantil'], null, 'Viajamos desde Miami, ¡no nos lo perdemos!', true),
      (38, 'Familia Echeverri',         3, array['novia','familia'],  'pendiente',  null, null, null, null, false),
      (39, 'Vecinos Clara y José',      2, array['novia'],            'rechazado',  null, null, null, null, true),
      (40, 'Manuela Franco',            2, array['novia','amigos'],   'pendiente',  null, null, null, null, false)
    ) as t(ord, display_name, seats, tags, st, people, menus, allergy, message, opened)
  loop
    insert into public.guest_groups (wedding_id, display_name, seats_allocated, tags, phone_e164, source,
                                     wa_consent_at, wa_consent_source, invitation_sent_at, first_opened_at)
    values (
      wid, rec.display_name, rec.seats, rec.tags,
      '+57300555' || lpad(rec.ord::text, 4, '0'), 'seed',
      now() - interval '11 days', 'seed', now() - interval '10 days',
      case when rec.opened then now() - interval '10 days' + (rec.ord || ' hours')::interval end
    )
    returning id into gid;

    insert into public.messages (wedding_id, group_id, direction, channel, status, phone_e164, template_id,
                                 body, sent_at, delivered_at, read_at)
    values (
      wid, gid, 'saliente', 'whatsapp_api',
      case when rec.opened then 'leido'::public.message_status else 'entregado'::public.message_status end,
      '+57300555' || lpad(rec.ord::text, 4, '0'), tpl, 'Invitación inicial',
      now() - interval '10 days', now() - interval '10 days',
      case when rec.opened then now() - interval '10 days' + (rec.ord || ' hours')::interval end
    );

    if rec.opened then
      insert into public.invitation_views (group_id, wedding_id, device, viewed_at)
      values (gid, wid, 'mobile', now() - interval '10 days' + (rec.ord || ' hours')::interval);
    end if;

    if rec.st = 'confirmado' then
      for i in 1 .. array_length(rec.people, 1) loop
        insert into public.guests (group_id, wedding_id, full_name, is_primary, is_child, attending,
                                   menu_choice, allergies, source, sort)
        values (
          gid, wid, rec.people[i], i = 1, rec.menus[i] = 'Infantil', true, rec.menus[i],
          case when rec.allergy is not null and split_part(rec.allergy, ':', 1) = split_part(rec.people[i], ' ', 1)
               then trim(split_part(rec.allergy, ':', 2))
               when rec.allergy is not null and position(':' in rec.allergy) = 0 and i = 1 then rec.allergy
          end,
          'rsvp', i
        );
      end loop;
      update public.rsvps set
        status = 'confirmado', attending_count = array_length(rec.people, 1),
        message_to_couple = rec.message, responded_at = now() - interval '9 days' + (rec.ord || ' hours')::interval,
        response_count = 1
      where group_id = gid;
    elsif rec.st = 'rechazado' then
      update public.rsvps set
        status = 'rechazado', attending_count = 0, message_to_couple = rec.message,
        responded_at = now() - interval '9 days' + (rec.ord || ' hours')::interval, response_count = 1
      where group_id = gid;
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Boda B · Mariana & Diego (México, Concierge, en diseño, 10 grupos, con mesas)
-- Sirve para probar el aislamiento entre bodas.
-- ---------------------------------------------------------------------------
insert into public.weddings (
  id, slug, event_type, status, partner_1_name, partner_2_name, display_title,
  event_at, timezone, country_code, template_id, palette_key, font_key, plan_id,
  rsvp_deadline, online_until, content, languages
)
values (
  '22222222-2222-4222-8222-222222222222', 'mariana-y-diego', 'boda', 'en_diseno',
  'Mariana', 'Diego', 'Mariana & Diego',
  '2027-06-12 23:00:00+00', 'America/Mexico_City', 'MX',
  (select id from public.templates where code = 'jardin-botanico'), 'eucalipto', 'botanica',
  (select id from public.plans where code = 'concierge'),
  '2027-05-20 05:59:00+00', '2028-06-12 00:00:00+00',
  '{
    "es": {
      "hero": { "kicker": "¡Nos casamos!", "title": "Mariana & Diego", "subtitle": "Entre bugambilias y jacarandas, queremos celebrarlo contigo.", "photo": "/demo/parejas/beso.jpg" },
      "story": { "title": "Cómo empezó todo", "body": "Diego llegó tarde a una clase de cerámica en Coyoacán y le tocó compartir torno con Mariana. La pieza salió chueca; lo demás, perfecto." },
      "dress_code": { "title": "Código de vestimenta", "body": "Formal de jardín. Te sugerimos tacón ancho: habrá pasto." },
      "itinerary": [
        { "time": "5:00 p. m.", "title": "Ceremonia", "description": "En la capilla de la hacienda" },
        { "time": "6:00 p. m.", "title": "Cóctel", "description": "Mezcal, aguas frescas y música en vivo" },
        { "time": "7:30 p. m.", "title": "Cena" },
        { "time": "9:00 p. m.", "title": "¡A bailar!" },
        { "time": "1:00 a. m.", "title": "Tornafiesta" }
      ],
      "gifts": {
        "title": "Mesa de regalos",
        "body": "Lo más importante es que estés con nosotros. Si quieres consentirnos:",
        "links": [{ "label": "Liverpool", "url": "https://mesaderegalos.liverpool.com.mx" }, { "label": "Amazon", "url": "https://www.amazon.com.mx" }],
        "bank": { "bank": "BBVA", "account_type": "CLABE", "number": "012180000000000000", "holder": "Mariana Treviño" }
      },
      "faq": [
        { "q": "¿Hay hospedaje cerca?", "a": "Sí, tenemos tarifa preferencial en Hotel Casa Tepoz. Menciona nuestra boda al reservar." },
        { "q": "¿Habrá transporte?", "a": "Saldrá un autobús desde el Ángel de la Independencia a las 2:30 p. m." }
      ],
      "menu_options": ["Filete", "Salmón", "Vegetariano"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Pista de demostración" }
    },
    "en": {
      "hero": { "kicker": "We''re getting married!", "title": "Mariana & Diego", "subtitle": "Among bougainvillea and jacarandas, we want to celebrate with you.", "photo": "/demo/parejas/beso.jpg" },
      "story": { "title": "How it all began", "body": "Diego showed up late to a pottery class in Coyoacán and had to share a wheel with Mariana. The bowl came out crooked; everything else was perfect." },
      "dress_code": { "title": "Dress code", "body": "Garden formal. Block heels recommended: there will be grass." },
      "itinerary": [
        { "time": "5:00 p.m.", "title": "Ceremony", "description": "At the hacienda chapel" },
        { "time": "6:00 p.m.", "title": "Cocktails", "description": "Mezcal, aguas frescas and live music" },
        { "time": "7:30 p.m.", "title": "Dinner" },
        { "time": "9:00 p.m.", "title": "Let''s dance!" }
      ],
      "gifts": { "title": "Gift registry", "body": "Your presence is the greatest gift. If you''d like to spoil us:", "links": [{ "label": "Liverpool", "url": "https://mesaderegalos.liverpool.com.mx" }] },
      "faq": [{ "q": "Is there lodging nearby?", "a": "Yes, Hotel Casa Tepoz has a special rate. Mention our wedding when booking." }],
      "menu_options": ["Steak", "Salmon", "Vegetarian"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Demo track" }
    }
  }',
  array['es', 'en']
);

insert into public.venues (wedding_id, kind, name, address, lat, lng, maps_url, waze_url, starts_at, sort)
values
  ('22222222-2222-4222-8222-222222222222', 'ceremonia', 'Capilla de la Hacienda San Gabriel',
   'Carretera Federal Cuernavaca–Tepoztlán km 8, Morelos', 18.9847, -99.0931,
   'https://maps.google.com/?q=18.9847,-99.0931', 'https://waze.com/ul?ll=18.9847,-99.0931&navigate=yes',
   '2027-06-12 23:00:00+00', 1),
  ('22222222-2222-4222-8222-222222222222', 'recepcion', 'Jardín de las Jacarandas',
   'Hacienda San Gabriel, Morelos', 18.9851, -99.0925,
   'https://maps.google.com/?q=18.9851,-99.0925', 'https://waze.com/ul?ll=18.9851,-99.0925&navigate=yes',
   '2027-06-13 00:00:00+00', 2);

insert into public.seating_tables (wedding_id, name, capacity, sort)
select '22222222-2222-4222-8222-222222222222', 'Mesa ' || n, 10, n from generate_series(1, 4) n;

insert into public.guest_groups (wedding_id, display_name, seats_allocated, tags, phone_e164, source, table_id)
select
  '22222222-2222-4222-8222-222222222222',
  (array['Familia Hernández', 'Familia López', 'Familia García', 'Ana Sofía Treviño', 'Rodrigo Salinas',
         'Familia Villarreal', 'Paola y Emilio', 'Tía Lupita', 'Familia Garza', 'Fernanda Ruiz'])[n],
  1 + (n % 4), array['novia'], '+52155555' || lpad(n::text, 5, '0'), 'seed',
  (select t.id from public.seating_tables t
   where t.wedding_id = '22222222-2222-4222-8222-222222222222' and t.sort = 1 + (n % 4))
from generate_series(1, 10) n;

-- ---------------------------------------------------------------------------
-- Boda C · Demo de venta (caduca en 7 días)
-- ---------------------------------------------------------------------------
insert into public.weddings (
  id, slug, event_type, status, is_demo, demo_expires_at, lead_name,
  partner_1_name, partner_2_name, display_title, event_at, timezone, country_code,
  template_id, palette_key, font_key, plan_id, content
)
values (
  '33333333-3333-4333-8333-333333333333', 'demo-sofia-y-mateo', 'boda', 'demo', true, now() + interval '7 days',
  'Sofía (lead de Instagram)', 'Sofía', 'Mateo', 'Sofía & Mateo',
  '2027-09-18 22:00:00+00', 'America/Guayaquil', 'EC',
  (select id from public.templates where code = 'sobre-marfil'), 'salvia', 'clasica',
  (select id from public.plans where code = 'control_total'),
  '{
    "es": {
      "hero": { "kicker": "Nos casamos", "title": "Sofía & Mateo", "subtitle": "Así se vería tu invitación: con tus nombres, tu fecha y tu historia.", "photo": "/demo/parejas/campo2.jpg" },
      "story": { "body": "Aquí va la historia de ustedes. La escribimos juntos en la reunión de diseño." },
      "dress_code": { "body": "Formal" },
      "gifts": { "body": "Aquí van los enlaces a tu mesa de regalos o tus datos bancarios." },
      "menu_options": ["Carne", "Pescado", "Vegetariano"],
      "music": { "path": "/demo/musica-demo.wav", "title": "Pista de demostración" }
    }
  }'
);

insert into public.venues (wedding_id, kind, name, address, maps_url, starts_at, sort)
values ('33333333-3333-4333-8333-333333333333', 'ceremonia', 'Hacienda La Danesa', 'Guayaquil, Ecuador',
        'https://maps.google.com/?q=Guayaquil', '2027-09-18 22:00:00+00', 1);

insert into public.guest_groups (wedding_id, display_name, seats_allocated, source)
values ('33333333-3333-4333-8333-333333333333', 'Familia Ejemplo', 4, 'seed');

-- ---------------------------------------------------------------------------
-- Respuestas rápidas de la bandeja (globales)
-- ---------------------------------------------------------------------------
insert into public.quick_replies (organization_id, title, body)
select '00000000-0000-4000-8000-000000000001', v.title, v.body
from (values
  ('Gracias', '¡Gracias por escribirnos! Se lo contamos a los novios de inmediato.'),
  ('Acompañantes', 'Tu invitación indica los lugares reservados para ti. Si necesitas un cambio, cuéntanos y lo consultamos con los novios.'),
  ('Cómo confirmar', 'Para confirmar, abre el enlace de tu invitación y toca «¿Nos acompañas?». ¡Es muy rápido!')
) as v(title, body)
where not exists (select 1 from public.quick_replies q where q.title = v.title and q.wedding_id is null);
