-- Le Mix multijoueur passe par un entracte entre deux manches (statut « intermission »).
-- La contrainte d'origine ne l'autorisait pas : le serveur ne pouvait pas enregistrer la fin
-- d'une manche de Mix. On élargit la liste des statuts (aucune donnée supprimée ni modifiée).
alter table public.rooms drop constraint if exists rooms_status_check;
alter table public.rooms add constraint rooms_status_check
  check (status in ('lobby', 'playing', 'intermission', 'finished'));
