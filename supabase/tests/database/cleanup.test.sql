-- Nettoyage automatique : salons expirés et invités inactifs, jamais les comptes.
begin;
select plan(6);

select tests.create_user('lea@test.local') as lea \gset
select tests.create_user(null, '{}', true) as vieil_invite \gset
select tests.create_user(null, '{}', true) as invite_recent \gset
select tests.create_user(null, '{}', true) as invite_en_salon \gset
update auth.users set created_at = now() - interval '30 days', last_sign_in_at = now() - interval '30 days' where id in (:'vieil_invite', :'invite_en_salon', :'lea');

set local role service_role;
select public.create_room('ABCDEF', 'lobby', '{}', array[:'invite_en_salon']::uuid[], '[]');
select public.create_room('GHJKMN', 'lobby', '{}', array[]::uuid[], '[]');
reset role;
update public.rooms set expires_at = now() - interval '1 hour' where code = 'GHJKMN';

set local role service_role;
select is(public.cleanup_expired_rooms(), 1, 'un salon expiré est supprimé');
select is(public.cleanup_inactive_guests(), 1, 'seul le vieil invité sans salon est supprimé');
reset role;
select ok(exists (select 1 from public.rooms where code = 'ABCDEF'), 'un salon actif est conservé');
select ok(exists (select 1 from auth.users where id = :'lea'), 'un compte permanent n''est jamais supprimé, même inactif');
select ok(exists (select 1 from auth.users where id = :'invite_recent'), 'un invité récent est conservé');

select tests.login_as(:'lea');
select throws_ok($$ select public.cleanup_inactive_guests() $$, '42501', null, 'un joueur ne peut pas lancer le nettoyage');
select tests.logout();

select * from finish();
rollback;
