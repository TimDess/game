-- Salons privés du spike Realtime : étanchéité entre salons.
begin;
select plan(7);

select tests.create_user(null, '{}', true) as ana \gset
select tests.create_user(null, '{}', true) as bob \gset
insert into realtime.messages (topic, extension, payload) values ('labo:ABCD', 'broadcast', '{"n":1}'), ('labo:WXYZ', 'broadcast', '{"n":2}');

select tests.login_as(:'ana', true);
select lives_ok($$ insert into public.labo_members (room_code) values ('ABCD') $$, 'un invité anonyme rejoint un salon');
select throws_ok($$ insert into public.labo_members (room_code, user_id) values ('ABCD', (select id from auth.users where id <> auth.uid() limit 1)) $$,
  '42501', null, 'personne ne peut inscrire quelqu''un d''autre');
select set_config('realtime.topic', 'labo:ABCD', true);
select is((select count(*)::int from realtime.messages), 2, 'membre de ABCD : le canal ABCD est autorisé en lecture');
select lives_ok($$ insert into realtime.messages (topic, extension, payload) values ('labo:ABCD', 'broadcast', '{}') $$, 'membre de ABCD : envoi autorisé');
select set_config('realtime.topic', 'labo:WXYZ', true);
select is_empty($$ select * from realtime.messages $$, 'non-membre de WXYZ : rien à écouter');
select throws_ok($$ insert into realtime.messages (topic, extension, payload) values ('labo:WXYZ', 'broadcast', '{}') $$, '42501', null, 'non-membre de WXYZ : envoi refusé');
select tests.logout();

select tests.login_as(:'bob', true);
select is_empty($$ select * from public.labo_members $$, 'Bob ne voit pas les salons d''Ana');
select tests.logout();

select * from finish();
rollback;
