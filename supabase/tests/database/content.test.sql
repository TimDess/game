-- Règles d'accès de la bibliothèque de contenus.
begin;
select plan(12);

select tests.create_user('admin@test.local', '{"display_name":"Admin","age_band":"18-25","adult_ok":true}') as admin \gset
select tests.create_user('lea@test.local', '{"display_name":"Léa","age_band":"26-40","adult_ok":true}') as lea \gset
update public.profiles set role = 'admin' where id = :'admin';

insert into public.content_items (id, game_type, status, category, difficulty, min_age, rating, scope, payload, verified_at) values
  ('quiz-publie', 'quiz', 'published', 'science', 2, 8, 'family', 'international', '{"prompt":"?"}', '2026-11-28'),
  ('quiz-relecture', 'quiz', 'review', 'science', 2, 8, 'family', 'international', '{"prompt":"?"}', null);

select is((select count(*)::int from public.game_types), 8, 'les 8 jeux sont déclarés');
select throws_ok($$ insert into public.content_items (id, game_type, status, category, difficulty, min_age, rating, scope, payload)
  values ('quiz-sans-verif', 'quiz', 'published', 'science', 2, 8, 'family', 'fr', '{}') $$, '23514', null, 'un contenu publié doit avoir une date de vérification');
select throws_ok($$ insert into public.content_items (id, game_type, category, difficulty, min_age, rating, scope, payload)
  values ('quiz-niveau-9', 'quiz', 'science', 9, 8, 'family', 'fr', '{}') $$, '23514', null, 'le niveau va de 1 à 5');

-- Visiteur : seulement les contenus publiés.
select tests.login_anon();
select results_eq($$ select id from public.content_items $$, array['quiz-publie'], 'un visiteur ne lit que les contenus publiés');
select throws_ok($$ insert into public.content_items (id, game_type, category, difficulty, min_age, rating, scope, payload)
  values ('quiz-pirate', 'quiz', 'science', 1, 8, 'family', 'fr', '{}') $$, '42501', null, 'un visiteur ne peut rien importer');
select tests.logout();

-- Joueur connecté : pareil.
select tests.login_as(:'lea');
select results_eq($$ select id from public.content_items $$, array['quiz-publie'], 'un joueur ne lit que les contenus publiés');
select throws_ok($$ insert into public.content_items (id, game_type, category, difficulty, min_age, rating, scope, payload)
  values ('quiz-pirate', 'quiz', 'science', 1, 8, 'family', 'fr', '{}') $$, '42501', null, 'un joueur ne peut pas importer');
update public.content_items set status = 'archived' where id = 'quiz-publie';
select tests.logout();
select is((select status from public.content_items where id = 'quiz-publie'), 'published', 'un joueur ne peut pas modifier un contenu');

-- Administrateur : lit tout, importe, change le statut, sans pouvoir supprimer.
select tests.login_as(:'admin');
select is((select count(*)::int from public.content_items), 2, 'un administrateur lit aussi les contenus en relecture');
select lives_ok($$ insert into public.content_items (id, game_type, category, difficulty, min_age, rating, scope, payload)
  values ('quiz-import', 'quiz', 'science', 1, 8, 'family', 'fr', '{"prompt":"!"}') $$, 'un administrateur importe un contenu');
update public.content_items set payload = '{"prompt":"!!"}' where id = 'quiz-import';
select is((select version from public.content_items where id = 'quiz-import'), 2, 'modifier le contenu incrémente sa version');
select throws_ok($$ delete from public.content_items where id = 'quiz-import' $$, '42501', null, 'personne ne supprime un contenu : on l''archive');
select tests.logout();

select * from finish();
rollback;
