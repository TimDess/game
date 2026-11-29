-- Phase 5 · Retrait du spike Realtime de la Phase 4 : les salons multijoueurs (rooms, room_members)
-- le remplacent. La page /labo/temps-reel est supprimée en même temps.
drop policy if exists "labo : écouter son salon" on realtime.messages;
drop policy if exists "labo : envoyer dans son salon" on realtime.messages;
drop function if exists public.is_labo_member(text);
drop table if exists public.labo_members;
