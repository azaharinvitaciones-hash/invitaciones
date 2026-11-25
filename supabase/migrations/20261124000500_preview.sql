-- =============================================================================
-- 0500 · Vista previa de la invitación para el equipo (editor de contenido)
-- Refactor: el objeto "wedding" de get_invitation se arma en una sola función,
-- compartida por get_invitation (invitado) y preview_invitation (staff).
-- =============================================================================

create or replace function public.invitation_wedding_json(w public.weddings)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_template_code text;
  v_privacy text;
  v_deadline timestamptz := coalesce(w.rsvp_deadline, w.event_at);
  v_can_edit boolean := now() <= coalesce(w.rsvp_deadline, w.event_at);
begin
  select t.code into v_template_code from public.templates t where t.id = w.template_id;
  select c.privacy_notice_md into v_privacy from public.country_settings c where c.country_code = w.country_code;
  return jsonb_build_object(
      'id', w.id,
      'slug', w.slug,
      'event_type', w.event_type,
      'is_demo', w.is_demo,
      'demo_expires_at', w.demo_expires_at,
      'display_title', w.display_title,
      'partner_1_name', w.partner_1_name,
      'partner_2_name', w.partner_2_name,
      'event_at', w.event_at,
      'timezone', w.timezone,
      'country_code', w.country_code,
      'languages', to_jsonb(w.languages),
      'default_language', w.default_language,
      'template_code', v_template_code,
      'palette_key', w.palette_key,
      'font_key', w.font_key,
      'content', w.content,
      'rsvp_deadline', v_deadline,
      'couple_contact_phone', case when v_can_edit then null else w.couple_contact_phone end,
      'privacy_notice_md', v_privacy,
      'features', jsonb_build_object(
        'named_passes', public.feature_enabled(w.features -> 'named_passes'),
        'menu_allergies', public.feature_enabled(w.features -> 'menu_allergies'),
        'gallery', public.feature_enabled(w.features -> 'gallery'),
        'itinerary', public.feature_enabled(w.features -> 'itinerary'),
        'photo_album', public.feature_enabled(w.features -> 'photo_album'),
        'second_language', public.feature_enabled(w.features -> 'second_language')
      ),
      'venues', coalesce((
        select jsonb_agg(jsonb_build_object(
          'kind', v.kind, 'name', v.name, 'address', v.address, 'lat', v.lat, 'lng', v.lng,
          'maps_url', v.maps_url, 'waze_url', v.waze_url, 'starts_at', v.starts_at, 'notes', v.notes
        ) order by v.sort, v.starts_at)
        from public.venues v where v.wedding_id = w.id
      ), '[]'::jsonb),
      'gallery', case when public.feature_enabled(w.features -> 'gallery') then coalesce((
        select jsonb_agg(jsonb_build_object('path', p.storage_path, 'width', p.width, 'height', p.height) order by p.sort)
        from public.photos p where p.wedding_id = w.id and p.kind = 'galeria' and not p.is_hidden
      ), '[]'::jsonb) else '[]'::jsonb end
    );
end;
$$;
revoke execute on function public.invitation_wedding_json(public.weddings) from public, anon, authenticated;

create or replace function public.get_invitation(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.guest_groups;
  w public.weddings;
  r public.rsvps;
  v_can_edit boolean;
begin
  if p_token is null or length(p_token) not between 20 and 64 then
    return null;
  end if;

  select * into g from public.guest_groups where token = p_token;
  if not found then
    return null;
  end if;

  select * into w from public.weddings where id = g.wedding_id;
  if public.wedding_is_closed(w) then
    return jsonb_build_object(
      'closed', true,
      'wedding', jsonb_build_object(
        'display_title', w.display_title,
        'partner_1_name', w.partner_1_name,
        'partner_2_name', w.partner_2_name,
        'event_type', w.event_type,
        'is_demo', w.is_demo
      )
    );
  end if;

  select * into r from public.rsvps where group_id = g.id;
  v_can_edit := now() <= coalesce(w.rsvp_deadline, w.event_at);

  return jsonb_build_object(
    'closed', false,
    'wedding', public.invitation_wedding_json(w),
    'group', jsonb_build_object(
      'display_name', g.display_name,
      'seats_allocated', g.seats_allocated,
      'language', coalesce(g.language, w.default_language),
      'table_name', (select t.name from public.seating_tables t where t.id = g.table_id),
      'guests', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', x.id, 'full_name', x.full_name, 'is_child', x.is_child, 'attending', x.attending,
          'menu_choice', x.menu_choice, 'allergies', x.allergies
        ) order by x.sort, x.created_at)
        from public.guests x where x.group_id = g.id
      ), '[]'::jsonb)
    ),
    'rsvp', jsonb_build_object(
      'status', r.status,
      'attending_count', r.attending_count,
      'message_to_couple', r.message_to_couple,
      'responded_at', r.responded_at,
      'can_edit', v_can_edit
    ),
    'pass_code', case
      when r.status = 'confirmado' and public.feature_enabled(w.features -> 'named_passes') then g.pass_code
      else null
    end
  );
end;
$$;
grant execute on function public.get_invitation(text) to anon, authenticated;

-- Vista previa para el equipo: la invitación tal cual, con un grupo de ejemplo.
create or replace function public.preview_invitation(p_wedding_id uuid, p_language text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  w public.weddings;
begin
  if not public.is_staff_of(p_wedding_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into w from public.weddings where id = p_wedding_id;
  return jsonb_build_object(
    'closed', false,
    'wedding', public.invitation_wedding_json(w),
    'group', jsonb_build_object(
      'display_name', 'Familia Ejemplo',
      'seats_allocated', 4,
      'language', coalesce(p_language, w.default_language),
      'table_name', null,
      'guests', '[]'::jsonb
    ),
    'rsvp', jsonb_build_object(
      'status', 'pendiente', 'attending_count', 0, 'message_to_couple', null, 'responded_at', null, 'can_edit', true
    ),
    'pass_code', null
  );
end;
$$;
revoke execute on function public.preview_invitation(uuid, text) from public, anon;
grant execute on function public.preview_invitation(uuid, text) to authenticated;
