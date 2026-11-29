-- Règles d'accès des données de compte (profils, préférences, tablées, historique).
begin;
select plan(30);

-- Identités de test : deux joueurs, un invité anonyme.
select tests.create_user('lea@test.local', '{"display_name":"Léa","age_band":"26-40","adult_ok":true}') as lea \gset
select tests.create_user('jo@test.local', '{"display_name":"Jo","age_band":"71+","adult_ok":true}') as jo \gset
select tests.create_user(null, '{}', true) as guest \gset

-- ─── Inscription et règle des 15 ans ───
select is((select count(*)::int from public.profiles), 2, 'un profil est créé pour chaque compte, pas pour l''invité');
select is((select display_name from public.profiles where id = :'lea'), 'Léa', 'le profil reprend le nom saisi');
select is((select role from public.profiles where id = :'lea'), 'player', 'un nouveau compte n''est jamais administrateur');
select throws_ok($$ select tests.create_user('kid@test.local', '{"display_name":"Kid","age_band":"11-14","adult_ok":true}') $$,
  '23514', null, 'inscription refusée pour une tranche d''âge sous 15 ans');
select throws_ok($$ select tests.create_user('x@test.local', '{"display_name":"X","age_band":"26-40"}') $$,
  '23514', null, 'inscription refusée sans confirmation « 15 ans et plus »');
select throws_ok($$ select tests.create_user('y@test.local', '{"display_name":"","age_band":"26-40","adult_ok":true}') $$,
  '23514', null, 'inscription refusée sans nom affiché');

-- ─── Visiteur non connecté ───
select tests.login_anon();
select throws_ok($$ select * from public.profiles $$, '42501', null, 'un visiteur n''a aucun accès aux profils');
select throws_ok($$ select * from public.saved_tables $$, '42501', null, 'un visiteur n''a aucun droit sur les tablées');
select tests.logout();

-- ─── Léa, connectée ───
select tests.login_as(:'lea');
select results_eq($$ select display_name from public.profiles $$, array['Léa'], 'Léa ne voit que son propre profil');
select lives_ok($$ update public.profiles set display_name = 'Léa B.' where id = auth.uid() $$, 'Léa peut renommer son profil');
select throws_ok($$ update public.profiles set role = 'admin' where id = auth.uid() $$, '42501', null, 'Léa ne peut pas se nommer administratrice');
select throws_ok($$ update public.profiles set age_band = '6-10' where id = auth.uid() $$, '23514', null, 'un compte ne peut pas passer sous 15 ans');
update public.profiles set display_name = 'Pirate' where id = :'jo';
select tests.logout();
select is((select display_name from public.profiles where id = :'jo'), 'Jo', 'Léa ne peut pas modifier le profil de Jo');

select tests.login_as(:'lea');
select lives_ok($$ insert into public.user_preferences (theme, motion, comfort) values ('dark', 'reduced', 'large') $$, 'Léa enregistre ses préférences');
select throws_ok($$ insert into public.user_preferences (user_id, theme) values ((select id from auth.users where email = 'jo@test.local'), 'dark') $$,
  '42501', null, 'Léa ne peut pas écrire les préférences de Jo');
select lives_ok($$ insert into public.saved_tables (name, players) values ('Noël chez mamie', '[{"id":"p1","name":"Léa"},{"id":"p2","name":"Jo"}]') $$,
  'Léa enregistre une tablée');
select throws_ok($$ insert into public.saved_tables (name, players) values ('noël chez MAMIE ', '[{"id":"p1"}]') $$,
  '23505', null, 'deux tablées ne peuvent pas porter le même nom');
select lives_ok($$ insert into public.game_history (client_id, mode, format, rounds, summary) values ('party-0001', 'mix', 'quick', 3, '{"players":[]}') $$,
  'Léa enregistre une partie');
select throws_ok($$ insert into public.game_history (client_id, mode, format, rounds, summary) values ('party-0001', 'mix', 'quick', 3, '{}') $$,
  '23505', null, 'une partie renvoyée deux fois n''est enregistrée qu''une fois');
select throws_ok($$ update public.game_history set rounds = 99 $$, '42501', null, 'l''historique ne se modifie pas');
select tests.logout();

-- Limite de 12 tablées par compte.
select tests.login_as(:'lea');
insert into public.saved_tables (name, players) select 'Tablée ' || g, '[{"id":"p"}]' from generate_series(2, 12) g;
select throws_ok($$ insert into public.saved_tables (name, players) values ('Treizième', '[{"id":"p"}]') $$, '23514', null, 'douze tablées maximum');
select tests.logout();

-- ─── Jo ne voit rien de Léa ───
select tests.login_as(:'jo');
select is_empty($$ select * from public.saved_tables $$, 'Jo ne voit pas les tablées de Léa');
select is_empty($$ select * from public.game_history $$, 'Jo ne voit pas l''historique de Léa');
select is_empty($$ select * from public.user_preferences $$, 'Jo ne voit pas les préférences de Léa');
delete from public.saved_tables;
select tests.logout();
select is((select count(*)::int from public.saved_tables where owner_id = :'lea'), 12, 'Jo ne peut pas supprimer les tablées de Léa');

-- ─── Invité anonyme : joue sans compte, mais ne stocke rien ───
select tests.login_as(:'guest', true);
select throws_ok($$ insert into public.saved_tables (name, players) values ('Invité', '[{"id":"p"}]') $$, '42501', null, 'un invité ne peut pas enregistrer de tablée');
select throws_ok($$ insert into public.game_history (client_id, mode, format, rounds, summary) values ('party-guest', 'mix', 'quick', 3, '{}') $$,
  '42501', null, 'un invité ne peut pas enregistrer d''historique');
select is_empty($$ select * from public.profiles $$, 'un invité n''a pas de profil');
select tests.logout();

-- ─── Suppression du compte : tout part avec lui ───
delete from auth.users where id = :'lea';
select is((select count(*)::int from public.saved_tables) + (select count(*)::int from public.game_history) + (select count(*)::int from public.user_preferences), 0,
  'supprimer un compte efface ses tablées, son historique et ses préférences');
select is((select count(*)::int from public.profiles where id = :'lea'), 0, 'supprimer un compte efface son profil');

select * from finish();
rollback;
