-- SOLO DESARROLLO LOCAL (PGlite): usuarios de prueba para entrar sin Supabase Auth.
-- Se ejecuta en cada arranque de la base local; es idempotente.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'admin@local.test',    '{"role":"super_admin"}', '{"full_name":"Ana Admin"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'staff@local.test',    '{"role":"staff"}',       '{"full_name":"Sergio Staff"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'valentina@local.test','{"role":"client"}',      '{"full_name":"Valentina Ríos"}'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'andres@local.test',   '{"role":"client"}',      '{"full_name":"Andrés Gómez"}'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'mariana@local.test',  '{"role":"client"}',      '{"full_name":"Mariana Treviño"}')
on conflict (id) do nothing;

insert into public.wedding_members (wedding_id, user_id, member_role)
select v.wedding_id::uuid, v.user_id::uuid, v.member_role::public.member_role
from (values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000002', 'staff'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000003', 'client'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000004', 'client'),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000005', 'client')
) as v(wedding_id, user_id, member_role)
where not exists (
  select 1 from public.wedding_members m where m.wedding_id = v.wedding_id::uuid and m.user_id = v.user_id::uuid
);

-- PIN de check-in de prueba para la boda A: 1234 (solo si no tiene uno).
update public.wedding_secrets set checkin_pin_hash = extensions.crypt('1234', extensions.gen_salt('bf', 8))
where wedding_id = '11111111-1111-4111-8111-111111111111' and checkin_pin_hash is null;

-- Un grupo de la boda B en inglés (para ver el segundo idioma)
update public.guest_groups set language = 'en' where display_name = 'Rodrigo Salinas' and language is null;
