-- Phase 5 · Nettoyage automatique (tâches planifiées pg_cron).
--   · salons expirés (12 h sans activité) : supprimés chaque heure ;
--   · invités anonymes inactifs depuis 7 jours, membres d'aucun salon : supprimés chaque nuit.
-- Les comptes permanents ne sont JAMAIS concernés.

create or replace function public.cleanup_expired_rooms()
returns integer
language sql
security definer
set search_path = ''
as $$
  with deleted as (delete from public.rooms where expires_at < now() returning 1)
  select count(*)::integer from deleted
$$;

create or replace function public.cleanup_inactive_guests()
returns integer
language sql
security definer
set search_path = ''
as $$
  with deleted as (
    delete from auth.users u
     where u.is_anonymous
       and u.created_at < now() - interval '7 days'
       and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '7 days'
       and not exists (select 1 from public.room_members m where m.user_id = u.id)
    returning 1
  )
  select count(*)::integer from deleted
$$;

revoke all on function public.cleanup_expired_rooms() from public;
revoke all on function public.cleanup_inactive_guests() from public;
grant execute on function public.cleanup_expired_rooms() to service_role;
grant execute on function public.cleanup_inactive_guests() to service_role;

-- Planification (seulement si pg_cron est disponible : il l'est sur Supabase, pas dans les tests locaux).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    execute $cron$select cron.schedule('grand-bazar-salons-expires', '17 * * * *', 'select public.cleanup_expired_rooms()')$cron$;
    execute $cron$select cron.schedule('grand-bazar-invites-inactifs', '41 3 * * *', 'select public.cleanup_inactive_guests()')$cron$;
  end if;
end;
$$;
