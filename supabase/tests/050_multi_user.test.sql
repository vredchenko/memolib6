-- Two accounts side by side: each gets its own library, and neither can see,
-- change or link to the other's.
begin;
select plan(27);

-- Creating an account creates its system folders and tags.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'alice@example.com'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'bob@example.com');

select is(
  (select array_agg(system_key order by system_key) from public.dirs
    where owner_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  array['root', 'userspace'], 'a new account gets its root and userspace folders');
select is(
  (select array_agg(system_key order by system_key) from public.tags
    where owner_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  array['pinned', 'starred'], 'a new account gets its pinned and starred tags');
select is(
  (select count(*) from public.rels r
    join public.dirs p on p.id = r.from_id and p.system_key = 'root'
    join public.dirs c on c.id = r.to_id and c.system_key = 'userspace'
    where r.owner_id = 'bbbbbbbb-0000-4000-8000-00000000000b' and r.system),
  1::bigint, 'the userspace folder is filed under the root');
select lives_ok(
  $$select internal.provision_user('aaaaaaaa-0000-4000-8000-00000000000a')$$,
  'provisioning an account twice is harmless');
select is(
  (select count(*) from public.dirs where owner_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  2::bigint, 'and creates nothing new');

-- Alice writes.
select set_config(
  'request.jwt.claims',
  '{"sub": "aaaaaaaa-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$select public.create_dir('Alice folder',
      (select id from public.dirs where system_key = 'userspace'),
      '11111111-0000-4000-8000-00000000000a')$$,
  'alice creates a folder in her userspace');
select public.create_memo('Alice memo', '11111111-0000-4000-8000-00000000000a', 'private',
  '22222222-0000-4000-8000-00000000000a');
select is(
  (select owner_id from public.memos where id = '22222222-0000-4000-8000-00000000000a'),
  'aaaaaaaa-0000-4000-8000-00000000000a'::uuid, 'a new row is owned by whoever made it');
select is(
  (public.hydrate() -> 'system' ->> 'userspace')::uuid,
  (select id from public.dirs where system_key = 'userspace'),
  'hydrate names the caller''s own system rows');
select throws_ok(
  $$select internal.provision_user('bbbbbbbb-0000-4000-8000-00000000000b')$$,
  '42501', null, 'provisioning is not callable through the API');

-- Bob looks.
reset role;
select set_config(
  'request.jwt.claims',
  '{"sub": "bbbbbbbb-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;

select is(
  (select count(*) from public.memos), 0::bigint, 'bob sees none of alice''s memos');
select is(
  (select count(*) from public.dirs), 2::bigint, 'bob sees only his own two system folders');
select is(
  (select count(*) from public.entities
    where id = '22222222-0000-4000-8000-00000000000a'),
  0::bigint, 'the entity registry does not reveal alice''s rows either');
select is(
  jsonb_array_length(public.hydrate() -> 'memos'), 0, 'hydrate returns only the caller''s library');

-- Bob tries to write.
select is_empty(
  $$update public.memos set title = 'taken'
    where id = '22222222-0000-4000-8000-00000000000a' returning id$$,
  'bob cannot change alice''s memo');
select is_empty(
  $$delete from public.memos where id = '22222222-0000-4000-8000-00000000000a' returning id$$,
  'bob cannot delete alice''s memo');
select throws_ok(
  $$insert into public.memos (title, owner_id)
    values ('planted', 'aaaaaaaa-0000-4000-8000-00000000000a')$$,
  '42501', null, 'bob cannot create a row owned by alice');
select throws_ok(
  $$select public.create_memo('intruder', '11111111-0000-4000-8000-00000000000a')$$,
  'P0001', 'folder 11111111-0000-4000-8000-00000000000a not found',
  'bob cannot create a memo in alice''s folder');
select throws_ok(
  $$select public.trash('22222222-0000-4000-8000-00000000000a')$$,
  'P0001', 'item 22222222-0000-4000-8000-00000000000a not found',
  'bob cannot trash alice''s memo');
select throws_ok(
  $$select public.delete_permanently('11111111-0000-4000-8000-00000000000a')$$,
  'P0001', 'item 11111111-0000-4000-8000-00000000000a not found',
  'bob cannot delete alice''s folder');
select public.create_memo('Bob memo', (select id from public.dirs where system_key = 'userspace'),
  '', '22222222-0000-4000-8000-00000000000b');
select throws_ok(
  $$insert into public.rels (type, from_id, to_id) values
    ('contains', '11111111-0000-4000-8000-00000000000a', '22222222-0000-4000-8000-00000000000b')$$,
  '23503', null, 'bob cannot file his memo in alice''s folder');

-- The same holds below the policies: as the database owner, with row-level
-- security out of the picture, the foreign keys still refuse a cross-owner
-- link and the trigger refuses a change of owner.
reset role;
select throws_ok(
  $$insert into public.rels (owner_id, type, from_id, from_kind, to_id, to_kind) values
    ('bbbbbbbb-0000-4000-8000-00000000000b', 'tagged_as',
     '22222222-0000-4000-8000-00000000000b', 'memo',
     (select id from public.tags
       where owner_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and system_key = 'pinned'),
     'tag')$$,
  '23503', null, 'a rel cannot join two owners'' items, even without row-level security');
select throws_ok(
  $$update public.memos set owner_id = 'bbbbbbbb-0000-4000-8000-00000000000b'
    where id = '22222222-0000-4000-8000-00000000000a'$$,
  'P0001', 'owner cannot be changed', 'a row cannot change owner');

-- Alice's library is as she left it.
select is(
  (select title from public.memos where id = '22222222-0000-4000-8000-00000000000a'),
  'Alice memo', 'alice''s memo is untouched');

-- Leaving: an account can delete itself, and only itself.
set local role anon;
select throws_ok('select public.delete_account()', '42501', null,
  'anonymous cannot call delete_account');
reset role;
select set_config(
  'request.jwt.claims',
  '{"sub": "aaaaaaaa-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok('select public.delete_account()', 'alice deletes her account');
reset role;
select is(
  (select array_agg(email::text order by email) from auth.users
    where email in ('alice@example.com', 'bob@example.com')),
  array['bob@example.com'], 'alice is gone and bob is not');
select is(
  (select count(*) from public.entities
    where owner_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  0::bigint, 'deleting an account removes everything it owned');

select * from finish();
rollback;
