-- Phase 4 · Bibliothèque de contenus en base (import et administration minimale).
--
-- Les colonnes portent ce qui est commun et filtrable (jeu, statut, niveau, âge, décennies).
-- Le contenu complet, propre à chaque jeu, est dans `payload` : il est validé par le schéma Zod
-- du jeu côté serveur avant toute écriture (route d'import), jamais par le navigateur seul.

create table public.game_types (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  mechanic text not null check (mechanic in ('answer', 'estimate', 'order', 'reveal', 'perform', 'deduce', 'write-vote', 'poll', 'draw')),
  enabled boolean not null default true
);

insert into public.game_types (id, mechanic) values
  ('quiz', 'answer'),
  ('info-intox', 'answer'),
  ('juste-chiffre', 'estimate'),
  ('qui-suis-je', 'reveal'),
  ('fais-le-deviner', 'perform'),
  ('imposteur', 'deduce'),
  ('chronologie', 'order'),
  ('la-majorite', 'poll');

create table public.content_items (
  id text primary key check (id ~ '^[a-z0-9-]+$' and char_length(id) <= 80),
  game_type text not null references public.game_types (id),
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  category text not null check (category ~ '^[a-z]+$'),
  difficulty smallint not null check (difficulty between 1 and 5),
  min_age smallint not null check (min_age between 0 and 18),
  rating text not null check (rating in ('family', 'teen', 'adult')),
  decades text[] not null default '{}' check (decades <@ array['1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s']),
  scope text not null check (scope in ('fr', 'international')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) < 16000),
  verified_at date,
  -- Un contenu publié doit avoir été vérifié par un humain (date de vérification).
  check (status <> 'published' or verified_at is not null),
  version integer not null default 1 check (version >= 1),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index content_items_game_status on public.content_items (game_type, status);

create or replace function public.bump_content_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.payload is distinct from old.payload then
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;
create trigger content_items_version before update on public.content_items
  for each row execute function public.bump_content_version();

alter table public.game_types enable row level security;
alter table public.content_items enable row level security;
revoke all on public.game_types from anon, authenticated;
revoke all on public.content_items from anon, authenticated;
grant select on public.game_types to anon, authenticated;
grant select on public.content_items to anon, authenticated;
grant insert, update on public.content_items to authenticated;

create policy "jeux : lecture publique" on public.game_types
  for select to anon, authenticated using (true);

-- Tout le monde lit les contenus publiés ; les administrateurs lisent aussi brouillons et relectures.
create policy "contenus : lecture des publiés" on public.content_items
  for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy "contenus : import par un administrateur" on public.content_items
  for insert to authenticated with check (public.is_admin());
create policy "contenus : édition par un administrateur" on public.content_items
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- Pas de suppression : un contenu retiré passe au statut « archived » (traçabilité).
