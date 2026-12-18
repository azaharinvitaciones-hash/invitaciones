-- =============================================================================
-- 1200 · Mensaje personalizado por WhatsApp
-- Plantilla con texto libre ({{2}}) y el enlace de la invitación fijo ({{3}}): así cada
-- mensaje lleva siempre el link del grupo. Debe crearse y aprobarse en Meta con el
-- mismo nombre, idioma y texto (categoría Marketing o Utility).
-- Propósito 'invitacion': al enviarse marca la invitación del grupo como enviada.
-- =============================================================================

insert into public.wa_templates (name, language, purpose, body_preview, variables)
values
  ('mensaje_personalizado', 'es', 'invitacion',
   E'Hola {{1}},\n\n{{2}}\n\nAbre tu invitación aquí: {{3}}\n\n¡Te esperamos!',
   '["nombre_grupo", "mensaje", "enlace"]')
on conflict (name, language) do nothing;
