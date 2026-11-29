-- Phase 4 · Identité : profils, préférences, tablées favorites, historique élémentaire.
--
-- Règles (voir docs/PHASE_0_CADRAGE.md §14) :
-- - les emails et mots de passe restent dans auth.users (gérés par Supabase Auth) ;
-- - RLS activée partout, une politique explicite par action ;
-- - un compte permanent est réservé aux 15 ans et plus (vérifié ici, côté base) ;
-- - les invités (connexion anonyme) n'ont ni profil, ni préférences, ni tablées, ni historique.

-- ─── Utilitaires ──────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Vrai seulement pour un compte permanent connecté (pas un visiteur, pas un invité anonyme).
create or replace function public.is_permanent_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;

-- Tranches d'âge autorisées pour un compte (15 ans et plus).
create or replace function public.is_account_age_band(band text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select band in ('15-17', '18-25', '26-40', '41-55', '56-70', '71+')
$$;

-- Ces fonctions sont appelées par les règles RLS au nom du joueur : droit d'exécution explicite
-- (le projet n'accorde aucun droit automatiquement).
grant execute on function public.is_permanent_user() to anon, authenticated, service_role;
grant execute on function public.is_account_age_band(text) to anon, authenticated, service_role;

-- ─── Profils ──────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 32),
  avatar jsonb not null default '{"shape":"round","color":"lilac"}'::jsonb check (jsonb_typeof(avatar) = 'object'),
  age_band text not null check (public.is_account_age_band(age_band)),
  role text not null default 'player' check (role in ('player', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Profil public minimal d''un compte permanent (15 ans et plus).';

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Création du profil à l'inscription, à partir des données saisies dans le formulaire.
-- Refuse l'inscription si l'âge n'est pas confirmé (15 ans et plus) : la règle ne dépend pas du navigateur.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  name text := btrim(coalesce(meta ->> 'display_name', ''));
  band text := meta ->> 'age_band';
begin
  if new.is_anonymous then
    return new; -- invité : pas de profil
  end if;
  if not coalesce((meta ->> 'adult_ok')::boolean, false) or not public.is_account_age_band(band) then
    raise exception 'Un compte est réservé aux 15 ans et plus.' using errcode = 'check_violation';
  end if;
  if char_length(name) not between 1 and 32 then
    raise exception 'Nom affiché invalide.' using errcode = 'check_violation';
  end if;
  insert into public.profiles (id, display_name, age_band) values (new.id, name, band);
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Le rôle (admin) n'est jamais modifiable par le joueur lui-même : droits par colonne.
grant update (display_name, avatar, age_band) on public.profiles to authenticated;

create policy "profil : lecture de soi" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profil : modification de soi" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Administrateur (édition des contenus). Security definer : lit profiles sans dépendre de la RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
    and public.is_permanent_user()
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ─── Préférences d'affichage ───────────────────────────────────────────────
create table public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  motion text not null default 'full' check (motion in ('full', 'reduced')),
  comfort text not null default 'normal' check (comfort in ('normal', 'large')),
  locale text not null default 'fr' check (locale ~ '^[a-z]{2}$'),
  updated_at timestamptz not null default now()
);
create trigger user_preferences_touch before update on public.user_preferences
  for each row execute function public.touch_updated_at();

alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from anon, authenticated;
grant select, insert, update on public.user_preferences to authenticated;

create policy "préférences : lecture de soi" on public.user_preferences
  for select to authenticated using (user_id = auth.uid() and public.is_permanent_user());
create policy "préférences : création pour soi" on public.user_preferences
  for insert to authenticated with check (user_id = auth.uid() and public.is_permanent_user());
create policy "préférences : modification de soi" on public.user_preferences
  for update to authenticated using (user_id = auth.uid() and public.is_permanent_user())
  with check (user_id = auth.uid());

-- ─── Tablées favorites ────────────────────────────────────────────────────
create table public.saved_tables (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 32),
  players jsonb not null check (jsonb_typeof(players) = 'array' and jsonb_array_length(players) between 1 and 8),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(players) + pg_column_size(settings) < 16000)
);
-- Une seule tablée par nom (insensible à la casse) : enregistrer à nouveau remplace.
create unique index saved_tables_owner_name on public.saved_tables (owner_id, lower(btrim(name)));
create trigger saved_tables_touch before update on public.saved_tables
  for each row execute function public.touch_updated_at();

-- Au plus 12 tablées par compte (même limite que sur l'appareil).
create or replace function public.limit_saved_tables()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.saved_tables where owner_id = new.owner_id) >= 12 then
    raise exception 'Douze tablées maximum.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger saved_tables_limit before insert on public.saved_tables
  for each row execute function public.limit_saved_tables();

alter table public.saved_tables enable row level security;
revoke all on public.saved_tables from anon, authenticated;
grant select, insert, update, delete on public.saved_tables to authenticated;

create policy "tablées : lecture des miennes" on public.saved_tables
  for select to authenticated using (owner_id = auth.uid() and public.is_permanent_user());
create policy "tablées : création pour moi" on public.saved_tables
  for insert to authenticated with check (owner_id = auth.uid() and public.is_permanent_user());
create policy "tablées : modification des miennes" on public.saved_tables
  for update to authenticated using (owner_id = auth.uid() and public.is_permanent_user())
  with check (owner_id = auth.uid());
create policy "tablées : suppression des miennes" on public.saved_tables
  for delete to authenticated using (owner_id = auth.uid() and public.is_permanent_user());

-- ─── Historique élémentaire des parties ─────────────────────────────────────
create table public.game_history (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Identifiant fourni par l'appareil : un renvoi après coupure réseau ne crée pas de doublon.
  client_id text not null check (char_length(client_id) between 8 and 64),
  played_at timestamptz not null default now(),
  mode text not null check (char_length(mode) between 1 and 32),
  format text not null check (format in ('quick', 'standard', 'evening', 'free')),
  participation text not null default 'solo' check (participation in ('solo', 'teams', 'coop')),
  rounds smallint not null check (rounds between 0 and 100),
  -- Résumé lisible : joueurs (nom, pion, total), jeux joués, gagnants. Jamais d'email ni d'âge exact.
  summary jsonb not null check (jsonb_typeof(summary) = 'object' and pg_column_size(summary) < 16000),
  unique (owner_id, client_id)
);
create index game_history_owner_played on public.game_history (owner_id, played_at desc);

alter table public.game_history enable row level security;
revoke all on public.game_history from anon, authenticated;
grant select, insert, delete on public.game_history to authenticated;

create policy "historique : lecture du mien" on public.game_history
  for select to authenticated using (owner_id = auth.uid() and public.is_permanent_user());
create policy "historique : ajout au mien" on public.game_history
  for insert to authenticated with check (owner_id = auth.uid() and public.is_permanent_user());
create policy "historique : suppression du mien" on public.game_history
  for delete to authenticated using (owner_id = auth.uid() and public.is_permanent_user());
