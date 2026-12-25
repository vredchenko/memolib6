-- The assets bucket and create_asset().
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
  (select public from storage.buckets where id = 'assets'), false,
  'the assets bucket exists and is private');
select is(
  (select file_size_limit from storage.buckets where id = 'assets'), 52428800::bigint,
  'the assets bucket caps uploads at 50 MiB');

-- Two stored files, as Storage would record them after an upload.
insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('assets', '55555555-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
    '{"size": 1234, "mimetype": "image/png"}'),
  ('assets', '55555555-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001',
    '{"size": 99, "mimetype": "application/pdf"}');
insert into public.memos (id, title) values
  ('66666666-0000-4000-8000-000000000001', 'has an attachment');

set local role anon;
select is(
  (select count(*) from storage.objects where name like '55555555-%'), 0::bigint,
  'anonymous sees no stored files');
select throws_ok(
  $$select public.create_asset('55555555-0000-4000-8000-000000000001', 'a.png',
      '00000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'anonymous cannot call create_asset');

reset role;
set local role authenticated;
select is(
  (select count(*) from storage.objects where name like '55555555-%'), 2::bigint,
  'a signed-in user sees the stored files');

select throws_ok(
  $$select public.create_asset('55555555-0000-4000-8000-0000000000ff', 'a.png',
      '00000000-0000-4000-8000-000000000002')$$,
  'P0001', 'no uploaded file for asset 55555555-0000-4000-8000-0000000000ff',
  'create_asset refuses an id with no stored file');
select throws_ok(
  $$select public.create_asset('55555555-0000-4000-8000-000000000001', 'a.png',
      '99999999-0000-4000-8000-000000000001')$$,
  'P0001', 'folder 99999999-0000-4000-8000-000000000001 not found',
  'create_asset refuses an unknown parent folder');
select throws_ok(
  $$select public.create_asset('55555555-0000-4000-8000-000000000001', 'a.png',
      '00000000-0000-4000-8000-000000000002', '99999999-0000-4000-8000-000000000002')$$,
  'P0001', 'memo 99999999-0000-4000-8000-000000000002 not found',
  'create_asset refuses an unknown memo');

select results_eq(
  $$select name, ext, size, mime
    from public.create_asset('55555555-0000-4000-8000-000000000001', 'Holiday Photo.PNG',
      '00000000-0000-4000-8000-000000000002', '66666666-0000-4000-8000-000000000001')$$,
  $$values ('Holiday Photo.PNG', 'png', 1234::bigint, 'image/png')$$,
  'create_asset takes size and media type from the stored file, and the extension from the name');
select is(
  (select from_id from public.rels
    where type = 'contains' and to_id = '55555555-0000-4000-8000-000000000001'),
  '00000000-0000-4000-8000-000000000002'::uuid,
  'create_asset files the asset under its parent folder');
select is(
  (select to_id from public.rels
    where type = 'attached' and from_id = '55555555-0000-4000-8000-000000000001'),
  '66666666-0000-4000-8000-000000000001'::uuid,
  'create_asset attaches the asset to the memo');

select is(
  (select ext from public.create_asset('55555555-0000-4000-8000-000000000002', 'README',
    '00000000-0000-4000-8000-000000000002')),
  '', 'a name with no extension gives an empty ext');
select is(
  (select count(*) from public.rels
    where type = 'attached' and from_id = '55555555-0000-4000-8000-000000000002'),
  0::bigint, 'without a memo, nothing is attached');

-- Orphans: a stored file with no asset row, once it is old enough.
reset role;
insert into storage.objects (bucket_id, name, owner_id, metadata, created_at) values
  ('assets', '55555555-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001',
    '{"size": 1}', now() - interval '2 hours'),
  ('assets', '55555555-0000-4000-8000-0000000000a2', 'aaaaaaaa-0000-4000-8000-000000000001',
    '{"size": 1}', now());
set local role authenticated;
select results_eq(
  $$select * from public.orphaned_asset_files() where orphaned_asset_files like '55555555-%'$$,
  $$values ('55555555-0000-4000-8000-0000000000a1')$$,
  'orphaned_asset_files lists old files with no asset row, and not registered or recent ones');
select is(
  -- now() does not move inside this transaction, so "no age limit" is
  -- written as a negative one.
  (select count(*) from public.orphaned_asset_files(interval '-1 second')
    where orphaned_asset_files like '55555555-%'),
  2::bigint, 'with no age limit, the recent orphan is listed too');
reset role;
set local role anon;
select throws_ok(
  'select public.orphaned_asset_files()', '42501', null,
  'anonymous cannot list orphaned files');
reset role;

select * from finish();
rollback;
