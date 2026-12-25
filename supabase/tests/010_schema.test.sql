-- Structure rules of the core schema: kinds, parents, cycles, cascades.
begin;
select plan(17);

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

-- Fixtures, created as the database owner.
insert into public.dirs (id, title) values
  ('11111111-0000-4000-8000-000000000001', 'A'),
  ('11111111-0000-4000-8000-000000000002', 'B'),
  ('11111111-0000-4000-8000-000000000003', 'C');
insert into public.memos (id, title) values
  ('22222222-0000-4000-8000-000000000001', 'memo');
insert into public.tags (id, name) values
  ('33333333-0000-4000-8000-000000000001', 'tag');
insert into public.assets (id, name, ext, size) values
  ('44444444-0000-4000-8000-000000000001', 'file', 'png', 10);

select is(
  (select count(*)::int from public.entities where id::text like '11111111-%'),
  3, 'each content row is registered in entities');

-- A contains B contains C; memo in A; asset attached to memo; memo tagged.
insert into public.rels (type, from_id, to_id) values
  ('contains', '11111111-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002'),
  ('contains', '11111111-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000003'),
  ('contains', '11111111-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001'),
  ('attached', '44444444-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001'),
  ('tagged_as', '22222222-0000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000001');

select is(
  (select from_kind::text || '>' || to_kind::text from public.rels
    where type = 'attached' and from_id = '44444444-0000-4000-8000-000000000001'),
  'asset>memo', 'rel kinds are resolved from the registry');

-- Kind rules.
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001')$$,
  '23514', null, 'a memo cannot contain a folder');
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('tagged_as', '22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001')$$,
  '23514', null, 'tagged_as must point at a tag');
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('attached', '22222222-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001')$$,
  '23514', null, 'attached runs from asset to memo, not the reverse');
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '11111111-0000-4000-8000-000000000001', '99999999-0000-4000-8000-000000000009')$$,
  '23503', null, 'a rel cannot point at a missing entity');

-- Parents.
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '11111111-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000001')$$,
  '23505', null, 'an entity has at most one parent');
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('tagged_as', '22222222-0000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000001')$$,
  '23505', null, 'the same rel cannot be created twice');

-- Cycles.
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '11111111-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001')$$,
  'P0001', 'a folder cannot be moved inside itself', 'a folder cannot contain itself');
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '11111111-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000001')$$,
  'P0001', 'a folder cannot be moved inside itself', 'a folder cannot move under its own descendant');
select throws_ok(
  $$update public.rels set from_id = '11111111-0000-4000-8000-000000000003'
    where type = 'contains' and to_id = '11111111-0000-4000-8000-000000000002'$$,
  'P0001', 'a folder cannot be moved inside itself', 'the cycle check also runs on update');

-- Column rules.
select throws_ok(
  $$insert into public.tags (name, color) values ('bad', '{"l": 2, "c": 0, "h": 0}')$$,
  '23514', null, 'tag colour must be in range');
select throws_ok(
  $$insert into public.memos (title) values ('')$$,
  '23514', null, 'titles cannot be empty');
select throws_ok(
  $$update public.memos set id = gen_random_uuid()
    where id = '22222222-0000-4000-8000-000000000001'$$,
  'P0001', 'id cannot be changed', 'ids are immutable');

-- updated_at.
update public.memos set updated_at = '2000-01-01', created_at = '2000-01-01'
  where id = '22222222-0000-4000-8000-000000000001';
select ok(
  (select updated_at > created_at from public.memos
    where id = '22222222-0000-4000-8000-000000000001'),
  'updated_at is maintained by trigger');

-- Deleting a row removes its registry entry and every rel that touches it.
delete from public.memos where id = '22222222-0000-4000-8000-000000000001';
select is(
  (select count(*)::int from public.entities
    where id = '22222222-0000-4000-8000-000000000001'),
  0, 'deleting a row removes its registry entry');
select is(
  (select count(*)::int from public.rels
    where '22222222-0000-4000-8000-000000000001' in (from_id, to_id)),
  0, 'deleting a row removes its rels');

select * from finish();
rollback;
