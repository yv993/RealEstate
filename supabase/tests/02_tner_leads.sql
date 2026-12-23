-- Tner: a signed-in non-admin must see no leads and no subscribers; a visitor neither.
-- Expected to FAIL before fix-tner-rls.sql is applied (the bug), and PASS after.
begin;
select plan(3);
insert into public.leads (name, email, message) values ('Ani', 'ani@test.local', 'Call me');
insert into public.subscribers (email) values ('s@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-0000-0000-000000000003","role":"authenticated"}';
select is_empty($$ select 1 from public.leads $$, 'stranger sees no leads');
select is_empty($$ select 1 from public.subscribers $$, 'stranger sees no subscribers');
set local role anon;
select is_empty($$ select 1 from public.leads $$, 'visitor sees no leads');
select * from finish();
rollback;
