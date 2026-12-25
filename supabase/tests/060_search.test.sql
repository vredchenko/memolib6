-- Full-text search: what it finds, what it leaves out, and whose memos.
begin;
select plan(15);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'alice@example.com'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'bob@example.com');

insert into public.memos (id, owner_id, title, body) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a',
   'Flatbread', 'Mix 300 g plain flour with yoghurt, rest, then roll thin.'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a',
   'Flour suppliers', 'A list of mills. Nothing about baking here.'),
  ('a1000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a',
   'Router settings', 'Channel 36, WPA3 only. <b>not markup</b> & more.'),
  ('a1000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-00000000000a',
   'Old flour notes', 'This one is in the trash.'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b',
   'Bob on flour', 'Bob keeps his flour in a tin.');
update public.memos set deleted_at = now() where id = 'a1000000-0000-4000-8000-000000000004';

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select is(
  (select array_agg(id order by id) from public.search_memos('yoghurt')),
  array['a1000000-0000-4000-8000-000000000001']::uuid[],
  'a word in the body finds the memo');
select is(
  (select array_agg(id order by id) from public.search_memos('router')),
  array['a1000000-0000-4000-8000-000000000003']::uuid[],
  'a word in the title finds the memo');
select is(
  (select array_agg(id) from public.search_memos('flour')),
  array['a1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001']::uuid[],
  'a title match ranks above a body match');
select is(
  (select count(*) from public.search_memos('flour')
    where id = 'a1000000-0000-4000-8000-000000000004'),
  0::bigint, 'a trashed memo is not found');
select is(
  (select count(*) from public.search_memos('flour')
    where id = 'b1000000-0000-4000-8000-000000000001'),
  0::bigint, 'another account''s memo is not found');
select is(
  (select array_agg(id order by id) from public.search_memos('yog')),
  array['a1000000-0000-4000-8000-000000000001']::uuid[],
  'the start of a word is enough');
select is(
  (select array_agg(id order by id) from public.search_memos('rolled')),
  array['a1000000-0000-4000-8000-000000000001']::uuid[],
  'word forms match: "rolled" finds "roll"');
select is(
  (select array_agg(id order by id) from public.search_memos('flour yoghurt')),
  array['a1000000-0000-4000-8000-000000000001']::uuid[],
  'every word must match');
select is(
  (select array_agg(id order by id) from public.search_memos('FLOUR, Yoghurt!')),
  array['a1000000-0000-4000-8000-000000000001']::uuid[],
  'case and punctuation are ignored');
select is(
  (select snippet from public.search_memos('yoghurt')),
  E'plain flour with \uE000yoghurt\uE001, rest, then roll thin',
  'the excerpt is a fragment of the body with the matched word marked');
select is(
  (select snippet from public.search_memos('wpa3')),
  E'Channel 36, \uE000WPA3\uE001 only.  not markup  & more',
  'tags in the body are dropped from the excerpt, and nothing is escaped');
select is((select count(*) from public.search_memos('')), 0::bigint, 'an empty query finds nothing');
select is((select count(*) from public.search_memos('& | ! :* ()')), 0::bigint,
  'query syntax typed by the user is not interpreted');
select is((select count(*) from public.search_memos('flour', 1)), 1::bigint,
  'the result count is capped by max_results');

reset role;
create function pg_temp.explain_lines(q text) returns setof text
language plpgsql as $$ begin return query execute 'explain ' || q; end $$;
set local enable_seqscan = off;
select matches(
  (select string_agg(line, E'\n') from (
     select * from pg_temp.explain_lines(
       $$select 1 from public.memos m
         where internal.memo_tsv(m.title, m.body) @@ internal.search_query('flour')$$)
   ) as t(line)),
  'memos_search_idx', 'the search condition can use the index');

select * from finish();
rollback;
