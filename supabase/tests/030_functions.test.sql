-- The multi-row operations, run as a signed-in user.
begin;
select plan(27);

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

set local role authenticated;

-- Tree used below, all under the system userspace folder (…0002):
--   P
--   ├── Q
--   │   └── m2  (with attachment a1, which is filed under P, outside Q)
--   └── m1
select lives_ok(
  $$select public.create_dir('P', '00000000-0000-4000-8000-000000000002',
      '11111111-0000-4000-8000-000000000001')$$,
  'create_dir creates a folder');
select is(
  (select from_id from public.rels
    where type = 'contains' and to_id = '11111111-0000-4000-8000-000000000001'),
  '00000000-0000-4000-8000-000000000002'::uuid,
  'create_dir links the folder to its parent');
select public.create_dir('Q', '11111111-0000-4000-8000-000000000001',
  '11111111-0000-4000-8000-000000000002');
select is(
  (public.create_memo('m1', '11111111-0000-4000-8000-000000000001', 'body one',
    '22222222-0000-4000-8000-000000000001')).title,
  'm1', 'create_memo returns the new memo');
select public.create_memo('m2', '11111111-0000-4000-8000-000000000002', 'body two',
  '22222222-0000-4000-8000-000000000002');
insert into public.assets (id, name, ext, size) values
  ('44444444-0000-4000-8000-000000000001', 'a1', 'png', 1);
insert into public.rels (type, from_id, to_id) values
  ('contains', '11111111-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001'),
  ('attached', '44444444-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000002');

select is(
  (public.create_dir('no parent')).title,
  'no parent', 'create_dir works without a parent');

-- Creation is all or nothing.
select throws_ok(
  $$select public.create_memo('orphan', '99999999-0000-4000-8000-000000000009')$$,
  'P0001', 'folder 99999999-0000-4000-8000-000000000009 not found',
  'create_memo rejects a missing parent');
select throws_ok(
  $$select public.create_memo('orphan', '22222222-0000-4000-8000-000000000001')$$,
  'P0001', null, 'create_memo rejects a parent that is not a folder');
select is(
  (select count(*)::int from public.memos where title = 'orphan'),
  0, 'a failed create leaves no memo behind');
select throws_ok(
  $$select public.create_memo('dup', '11111111-0000-4000-8000-000000000001', '',
      '22222222-0000-4000-8000-000000000001')$$,
  '23505', null, 'create_memo rejects an id that is already used');

-- hydrate.
select ok(
  public.hydrate() ?& array['dirs', 'memos', 'tags', 'assets', 'rels'],
  'hydrate returns all five collections');
select ok(
  (select bool_and(not (m ? 'body') and m ? 'title')
    from jsonb_array_elements(public.hydrate() -> 'memos') m),
  'hydrate leaves memo bodies out');
select is(
  (select count(*)::int from jsonb_array_elements(public.hydrate() -> 'dirs') d
    where d ->> 'id' = '00000000-0000-4000-8000-000000000001'),
  1, 'hydrate includes the system root folder');

-- move_entity.
select is(
  (public.move_entity('22222222-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000002')).from_id,
  '11111111-0000-4000-8000-000000000002'::uuid,
  'move_entity moves a memo to another folder');
select is(
  (select count(*)::int from public.rels
    where type = 'contains' and to_id = '22222222-0000-4000-8000-000000000001'),
  1, 'a moved memo still has exactly one parent');
select public.move_entity('22222222-0000-4000-8000-000000000001',
  '11111111-0000-4000-8000-000000000001');
select throws_ok(
  $$select public.move_entity('11111111-0000-4000-8000-000000000001',
      '11111111-0000-4000-8000-000000000002')$$,
  'P0001', 'a folder cannot be moved inside itself',
  'move_entity will not move a folder into its own subfolder');
select throws_ok(
  $$select public.move_entity('00000000-0000-4000-8000-000000000002',
      '11111111-0000-4000-8000-000000000001')$$,
  'P0001', null, 'move_entity will not move a system folder');
select throws_ok(
  $$select public.move_entity('22222222-0000-4000-8000-000000000001',
      '22222222-0000-4000-8000-000000000002')$$,
  'P0001', 'folder 22222222-0000-4000-8000-000000000002 not found',
  'move_entity requires the target to be a folder');

-- trash.
select is(
  cardinality(public.trash('22222222-0000-4000-8000-000000000002')),
  2, 'trashing a memo takes its attachment with it');
select isnt(
  (select deleted_at from public.assets where id = '44444444-0000-4000-8000-000000000001'),
  null, 'the attachment is marked as trashed');
select is(
  (select count(*)::int from public.rels
    where to_id = '22222222-0000-4000-8000-000000000002'),
  2, 'trashing keeps the rels');
select is(
  cardinality(public.trash('11111111-0000-4000-8000-000000000001')),
  5, 'trashing a folder takes everything inside it');
select is(
  (select count(*)::int from public.memos
    where id::text like '22222222-%' and deleted_at is null),
  0, 'every memo in the trashed folder is trashed');
select throws_ok(
  $$select public.trash('00000000-0000-4000-8000-000000000002')$$,
  'P0001', null, 'a folder holding system or user content under a system folder cannot be trashed');
select throws_ok(
  $$select public.trash('00000000-0000-4000-8000-000000000011')$$,
  'P0001', 'blocked by 1 system item(s)', 'a system tag cannot be trashed');
select throws_ok(
  $$select public.trash('99999999-0000-4000-8000-000000000009')$$,
  'P0001', 'item 99999999-0000-4000-8000-000000000009 not found',
  'trashing a missing item is an error');

-- delete_permanently and empty_trash.
select is(
  cardinality(public.delete_permanently('22222222-0000-4000-8000-000000000002')),
  2, 'deleting a memo for good deletes its attachment');
select ok(
  cardinality(public.empty_trash()) >= 3,
  'empty_trash deletes what is left in the Trash');
reset role;
select is(
  (select count(*)::int from public.entities
    where id::text like any (array['11111111-%', '22222222-%', '44444444-%'])
      and id <> (select id from public.dirs where title = 'no parent')),
  0, 'nothing from the trashed tree survives, and system rows are untouched');

select * from finish();
rollback;
