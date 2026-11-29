-- Phase 5 · Salons multijoueurs.
--
-- Le serveur fait autorité : l'état complet d'un salon (questions, bonnes réponses, choix de chacun)
-- n'est lisible par AUCUN client. Seul le serveur de l'application (clé secrète, côté Vercel) le lit
-- et l'écrit, en « comparer puis écrire » sur la version, puis diffuse à chacun la vue qui lui revient :
--   canal privé room:<CODE>           → vue publique (membres du salon uniquement)
--   canal privé room:<CODE>:<joueur>  → vue privée (ce joueur uniquement)

create table public.rooms (
  code text primary key check (code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  version integer not null default 1 check (version >= 1),
  status text not null check (status in ('lobby', 'playing', 'finished')),
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 500000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Un salon inactif expire 12 h après sa dernière action (nettoyage planifié plus tard).
  expires_at timestamptz not null default now() + interval '12 hours'
);

create table public.room_members (
  room_code text not null references public.rooms (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (room_code, user_id)
);
create index room_members_user on public.room_members (user_id);

-- Aucun accès client : RLS activée, aucune politique pour anon et authenticated.
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
revoke all on public.rooms from anon, authenticated;
revoke all on public.room_members from anon, authenticated;
grant select, insert, update, delete on public.rooms to service_role;
grant select, insert, update, delete on public.room_members to service_role;

-- ─── Canaux Realtime privés ────────────────────────────────────────────────
-- room:<CODE> pour tout membre ; room:<CODE>:<id> seulement pour ce joueur.
create or replace function public.can_use_room_topic(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_members m
    where m.user_id = auth.uid()
      and (topic = 'room:' || m.room_code or topic = 'room:' || m.room_code || ':' || auth.uid()::text)
  )
$$;
revoke all on function public.can_use_room_topic(text) from public;
grant execute on function public.can_use_room_topic(text) to authenticated;

create policy "salons : recevoir" on realtime.messages
  for select to authenticated
  using (extension in ('broadcast', 'presence') and public.can_use_room_topic(realtime.topic()));
-- Les clients n'envoient rien eux-mêmes (le serveur diffuse) : seule la présence (« qui est connecté ») est autorisée.
create policy "salons : présence" on realtime.messages
  for insert to authenticated
  with check (extension = 'presence' and public.can_use_room_topic(realtime.topic()));

-- ─── Écritures du serveur (clé secrète uniquement) ─────────────────────────
-- Messages à diffuser : tableau JSON de { topic, event, payload }.
create or replace function public.send_room_messages(p_messages jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare m jsonb;
begin
  for m in select * from jsonb_array_elements(coalesce(p_messages, '[]'::jsonb)) loop
    perform realtime.send(m -> 'payload', m ->> 'event', m ->> 'topic', true);
  end loop;
end;
$$;

create or replace function public.sync_room_members(p_code text, p_members uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.room_members where room_code = p_code and not (user_id = any (p_members));
  insert into public.room_members (room_code, user_id) select p_code, unnest(p_members) on conflict do nothing;
$$;

create or replace function public.create_room(p_code text, p_status text, p_state jsonb, p_members uuid[], p_messages jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.rooms (code, status, state) values (p_code, p_status, p_state) on conflict (code) do nothing;
  if not found then
    return false; -- code déjà pris : le serveur en tire un autre
  end if;
  perform public.sync_room_members(p_code, p_members);
  perform public.send_room_messages(p_messages);
  return true;
end;
$$;

-- « Comparer puis écrire » : l'écriture n'a lieu que si personne n'a modifié le salon entre-temps.
create or replace function public.commit_room(p_code text, p_expected_version integer, p_status text, p_state jsonb, p_members uuid[], p_messages jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.rooms
     set version = version + 1, status = p_status, state = p_state, updated_at = now(), expires_at = now() + interval '12 hours'
   where code = p_code and version = p_expected_version;
  if not found then
    return false; -- conflit : le serveur recharge et réessaie
  end if;
  perform public.sync_room_members(p_code, p_members);
  perform public.send_room_messages(p_messages);
  return true;
end;
$$;

revoke all on function public.send_room_messages(jsonb) from public;
revoke all on function public.sync_room_members(text, uuid[]) from public;
revoke all on function public.create_room(text, text, jsonb, uuid[], jsonb) from public;
revoke all on function public.commit_room(text, integer, text, jsonb, uuid[], jsonb) from public;
grant execute on function public.create_room(text, text, jsonb, uuid[], jsonb) to service_role;
grant execute on function public.commit_room(text, integer, text, jsonb, uuid[], jsonb) to service_role;
