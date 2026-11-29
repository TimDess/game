-- Phase 4 · Spike Realtime (jetable). Valide, avant le multijoueur, le principe des salons privés :
-- seul un membre d'un salon peut écouter ou envoyer des messages sur son canal `labo:<CODE>`.
-- La Phase 5 remplacera `labo_members` par `room_players` ; cette migration sera alors retirée par une autre.

create table public.labo_members (
  room_code text not null check (room_code ~ '^[A-Z0-9]{4,6}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_code, user_id)
);

alter table public.labo_members enable row level security;
revoke all on public.labo_members from anon, authenticated;
grant select, insert, delete on public.labo_members to authenticated;

-- Invités anonymes compris : rejoindre un salon ne demande pas de compte.
create policy "labo : je rejoins un salon" on public.labo_members
  for insert to authenticated with check (user_id = auth.uid());
create policy "labo : je vois mes salons" on public.labo_members
  for select to authenticated using (user_id = auth.uid());
create policy "labo : je quitte un salon" on public.labo_members
  for delete to authenticated using (user_id = auth.uid());

-- Membre du salon dont le canal est en cours d'autorisation (security definer : lit la table sans dépendre de sa RLS).
create or replace function public.is_labo_member(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select topic like 'labo:%' and exists (
    select 1 from public.labo_members m where m.user_id = auth.uid() and 'labo:' || m.room_code = topic
  )
$$;
revoke all on function public.is_labo_member(text) from public;
grant execute on function public.is_labo_member(text) to authenticated;

-- Autorisation Realtime des canaux privés : écouter (select) et envoyer (insert), diffusion et présence.
create policy "labo : écouter son salon" on realtime.messages
  for select to authenticated using (public.is_labo_member(realtime.topic()));
create policy "labo : envoyer dans son salon" on realtime.messages
  for insert to authenticated with check (public.is_labo_member(realtime.topic()));
