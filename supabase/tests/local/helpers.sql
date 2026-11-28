-- Aides de test : se faire passer pour un visiteur, un joueur connecté ou un invité anonyme.
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create function tests.create_user(p_email text, p_meta jsonb default '{"display_name":"Test","age_band":"26-40","adult_ok":true}', p_anonymous boolean default false)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into auth.users (email, raw_user_meta_data, is_anonymous) values (p_email, p_meta, p_anonymous) returning id into v_id;
  return v_id;
end $$;

create function tests.login_as(p_id uuid, p_anonymous boolean default false) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'is_anonymous', p_anonymous)::text, true);
  execute 'set local role authenticated';
end $$;

create function tests.login_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;

create function tests.logout() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;
