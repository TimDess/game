-- Salons multijoueurs : état réservé au serveur, canaux privés par membre et par joueur.
begin;
select plan(15);

select tests.create_user(null, '{}', true) as ana \gset
select tests.create_user(null, '{}', true) as bob \gset
select tests.create_user(null, '{}', true) as eve \gset

-- Le serveur (clé secrète) crée le salon avec Ana et Bob.
set local role service_role;
select ok(public.create_room('K7MP2Q', 'lobby', '{"secret":"bonne réponse"}', array[:'ana', :'bob']::uuid[],
  jsonb_build_array(jsonb_build_object('topic', 'room:K7MP2Q', 'event', 'state', 'payload', '{"v":1}'::jsonb))), 'le serveur crée un salon');
select ok(not public.create_room('K7MP2Q', 'lobby', '{}', array[]::uuid[], '[]'), 'un code déjà pris est refusé');
select ok(public.commit_room('K7MP2Q', 1, 'playing', '{"v":2}', array[:'ana', :'bob']::uuid[], '[]'), 'écriture à la bonne version');
select ok(not public.commit_room('K7MP2Q', 1, 'playing', '{"v":3}', array[:'ana']::uuid[], '[]'), 'écriture refusée sur une version périmée (pas de double transition)');
select ok(public.commit_room('K7MP2Q', 2, 'intermission', '{"v":3}', array[:'ana', :'bob']::uuid[], '[]'), 'un salon peut passer en entracte (Mix multijoueur)');
select is((select version from public.rooms where code = 'K7MP2Q'), 3, 'la version avance d''un seul cran par écriture');
select is((select count(*)::int from realtime.messages where topic = 'room:K7MP2Q'), 1, 'la création diffuse la vue du salon');
reset role;

-- Aucun client ne lit l'état complet ni ne peut écrire à la place du serveur.
select tests.login_as(:'ana', true);
select throws_ok($$ select * from public.rooms $$, '42501', null, 'un membre ne lit pas l''état complet du salon');
select throws_ok($$ select public.commit_room('K7MP2Q', 2, 'finished', '{}', array[]::uuid[], '[]') $$, '42501', null, 'un joueur ne peut pas écrire l''état');
select throws_ok($$ select public.create_room('ZZZZZZ', 'lobby', '{}', array[]::uuid[], '[]') $$, '42501', null, 'un joueur ne peut pas créer de salon sans le serveur');

-- Canaux privés.
select set_config('realtime.topic', 'room:K7MP2Q', true);
select is((select count(*)::int from realtime.messages), 1, 'Ana reçoit le canal du salon');
select set_config('realtime.topic', 'room:K7MP2Q:' || :'ana', true);
select ok((select public.can_use_room_topic(realtime.topic())), 'Ana peut écouter son canal privé');
select set_config('realtime.topic', 'room:K7MP2Q:' || :'bob', true);
select ok(not (select public.can_use_room_topic(realtime.topic())), 'Ana ne peut pas écouter le canal privé de Bob');
select tests.logout();

select tests.login_as(:'eve', true);
select set_config('realtime.topic', 'room:K7MP2Q', true);
select is_empty($$ select * from realtime.messages $$, 'Eve, qui n''est pas membre, ne reçoit rien');
select throws_ok($$ insert into realtime.messages (topic, extension, payload) values ('room:K7MP2Q', 'broadcast', '{"triche":true}') $$, '42501', null, 'personne ne peut diffuser à la place du serveur');
select tests.logout();

select * from finish();
rollback;
