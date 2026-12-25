-- Full-text search over memo titles and bodies, with Postgres's own text
-- search. See docs/decisions/0007-search-with-postgres-full-text.md.

-- What is searched: the title, weighted above the body. English stemming, so
-- "roll" finds "rolled". Kept as an expression index, not a stored column, so
-- reading a memo never carries the vector along.
create function internal.memo_tsv(title text, body text) returns tsvector
language sql immutable parallel safe set search_path = '' as $$
  select pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.english', title), 'A')
      || pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.english', body), 'B');
$$;

create index memos_search_idx on public.memos
  using gin (internal.memo_tsv(title, body));

-- Turns what was typed into a query: every word must match, and each matches
-- as a prefix, so results narrow as the user types ("flo" finds "flour").
-- Punctuation is dropped, so nothing typed can be read as query syntax.
-- Null when no word is left.
create function internal.search_query(q text) returns tsquery
language sql immutable parallel safe set search_path = '' as $$
  select pg_catalog.to_tsquery(
    'pg_catalog.english',
    pg_catalog.string_agg(w[1] || ':*', ' & '))
  from pg_catalog.regexp_matches(pg_catalog.lower(q), '[[:alnum:]]+', 'g') as w;
$$;

revoke execute on function internal.memo_tsv(text, text) from public, anon;
revoke execute on function internal.search_query(text) from public, anon;
grant execute on function internal.memo_tsv(text, text) to authenticated;
grant execute on function internal.search_query(text) to authenticated;

-- Memos matching `q`, best first, with a short excerpt of the body around the
-- match. Runs as the caller, so the row policies decide what can be found.
-- Trashed memos are left out.
--
-- In the excerpt, matched words sit between U+E000 and U+E001 (private-use
-- characters, which do not occur in ordinary text). The caller turns those
-- into highlighting; the excerpt is plain text, never markup.
create function public.search_memos(q text, max_results integer default 50)
returns table (id uuid, rank real, snippet text)
language sql stable set search_path = '' as $$
  with query as (
    select internal.search_query(q) as tsq
  ),
  hits as (
    select m.id, m.body, m.updated_at,
           pg_catalog.ts_rank(internal.memo_tsv(m.title, m.body), query.tsq) as rank
    from public.memos m, query
    where m.deleted_at is null
      and internal.memo_tsv(m.title, m.body) @@ query.tsq
    order by rank desc, m.updated_at desc
    limit least(greatest(coalesce(max_results, 50), 1), 200)
  )
  select h.id, h.rank,
         pg_catalog.ts_headline(
           'pg_catalog.english', h.body, query.tsq,
           E'StartSel=\uE000, StopSel=\uE001, MaxWords=18, MinWords=8, MaxFragments=1')
  from hits h, query
  order by h.rank desc, h.updated_at desc;
$$;

revoke execute on function public.search_memos(text, integer) from public, anon;
grant execute on function public.search_memos(text, integer) to authenticated;
