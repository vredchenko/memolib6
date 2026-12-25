-- Who can do what: anonymous, signed-in, and the rules for system rows.
begin;
select plan(16);

-- The account these tests act as. Its system rows are swapped for ones with
-- fixed ids, so the tests below can name them. Rows inserted here without an
-- owner get this account, through the session claims, as they would through
-- the API.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'tester@example.com');
select set_config(
  'request.jwt.claims',
  '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}', true);
delete from public.rels where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001';
delete from public.dirs where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001';
delete from public.tags where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into public.dirs (id, system, system_key, title) values
  ('00000000-0000-4000-8000-000000000001', true, 'root', 'memolib root'),
  ('00000000-0000-4000-8000-000000000002', true, 'userspace', 'memolib userspace');
insert into public.tags (id, system, system_key, name) values
  ('00000000-0000-4000-8000-000000000010', true, 'starred', 'starred'),
  ('00000000-0000-4000-8000-000000000011', true, 'pinned', 'pinned');
insert into public.rels (id, system, type, from_id, to_id) values
  ('00000000-0000-4000-8000-000000000020', true, 'contains',
   '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');

select is(
  (select count(*)::int from pg_tables
    where schemaname = 'public' and not rowsecurity),
  0, 'every public table has row-level security enabled');

insert into public.dirs (id, title) values
  ('11111111-0000-4000-8000-000000000001', 'A');

-- Anonymous: nothing.
set local role anon;
select throws_ok('select * from public.memos', '42501', null, 'anon cannot read memos');
select throws_ok('select * from public.dirs', '42501', null, 'anon cannot read dirs');
select throws_ok('select * from public.rels', '42501', null, 'anon cannot read rels');
select throws_ok(
  $$insert into public.memos (title) values ('x')$$,
  '42501', null, 'anon cannot write');
reset role;

-- Signed in: full access to ordinary rows.
set local role authenticated;
select is(
  (select count(*)::int from public.dirs where system),
  2, 'a signed-in user sees the system folders');
select lives_ok(
  $$insert into public.memos (id, title) values
    ('22222222-0000-4000-8000-000000000001', 'mine')$$,
  'a signed-in user can create a memo');
select lives_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '00000000-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001'),
    ('tagged_as', '22222222-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000011')$$,
  'a memo can be filed under the system userspace and pinned with the system tag');
select lives_ok(
  $$update public.memos set body = 'text'
    where id = '22222222-0000-4000-8000-000000000001'$$,
  'a signed-in user can edit a memo');

-- The registry is read-only through the API.
select throws_ok(
  $$insert into public.entities (id, kind) values (gen_random_uuid(), 'memo')$$,
  '42501', null, 'the registry cannot be written directly');

-- System rows.
select throws_ok(
  $$insert into public.tags (name, system) values ('fake', true)$$,
  'P0001', 'system rows cannot be created through the API',
  'a user cannot create a system row');
select throws_ok(
  $$update public.dirs set title = 'renamed'
    where id = '00000000-0000-4000-8000-000000000001'$$,
  'P0001', 'system rows cannot be changed or deleted',
  'a user cannot rename a system folder');
select throws_ok(
  $$delete from public.tags where id = '00000000-0000-4000-8000-000000000011'$$,
  'P0001', 'system rows cannot be changed or deleted',
  'a user cannot delete a system tag');
select throws_ok(
  $$delete from public.rels where id = '00000000-0000-4000-8000-000000000020'$$,
  'P0001', 'system rows cannot be changed or deleted',
  'a user cannot detach the userspace folder from the root');
select throws_ok(
  $$update public.memos set system = true
    where id = '22222222-0000-4000-8000-000000000001'$$,
  'P0001', 'a row cannot be made a system row',
  'a user cannot promote a row to system');

-- Deleting through the API still cleans up the registry and rels.
delete from public.memos where id = '22222222-0000-4000-8000-000000000001';
reset role;
select is(
  (select count(*)::int from public.rels
    where '22222222-0000-4000-8000-000000000001' in (from_id, to_id)),
  0, 'a user delete removes the rels, including the one to a system tag');

select * from finish();
rollback;
