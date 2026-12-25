# ADR 0007: Search uses Postgres full-text search

- **Date:** 2026-12-25
- **Status:** accepted

## Context

The search box filtered the note list by title and tag name, in the browser,
on data already loaded. It could not search memo bodies: the list is loaded
without them, to keep it small, so only the open memo's body is in the
browser at any time.

Searching bodies therefore has to happen where the bodies are.

## Options

- **Load every body into the browser and filter there.** No server work, and
  any substring matches. The whole library is downloaded on every start,
  which stops being reasonable at a few thousand memos.
- **A separate search engine (Meilisearch, Typesense).** Typo tolerance and
  good ranking out of the box. One more service in the stack, an index to
  keep in step with the database, and a second place to enforce who may read
  what.
- **`pg_trgm` trigram matching.** Finds any substring and tolerates typos. No
  notion of words, so no stemming, and ranking long text by trigram
  similarity is poor.
- **Postgres full-text search (chosen).** Built in, indexed, word-aware,
  ranked, and it runs inside the database, so row-level security applies to
  search results with no extra work.

## Decision

A memo's searchable text is its title, weighted above its body, as an English
`tsvector`. It is an expression index (`memos_search_idx`), not a stored
column, so reading a memo never carries the vector.

`search_memos(q, max_results)` takes what the user typed and returns matching
memo ids, best first, each with a short excerpt of the body. It runs with the
caller's rights. Trashed memos are left out.

The typed text is reduced to its words; each must match, and each matches as
a prefix, so results narrow while typing. Punctuation is dropped before the
query is built, so nothing the user types is read as query syntax.

In the excerpt the matched words sit between two private-use characters. The
browser splits on them and renders the runs as text, so a memo's content can
never become markup in the result list.

The browser still matches titles and tag names itself, as before, and shows
the union: a memo is listed if its title or a tag contains the typed text, or
if the database found it.

## Consequences

- Search results obey the same policies as everything else: an account finds
  only its own memos. A database test checks this.
- Word forms match ("rolled" finds "roll"), and the start of a word is
  enough. The middle of a word is not: "ghurt" does not find "yoghurt" in a
  body, though it does in a title, which the browser matches by substring.
- Stemming and stop words are English. Text in other languages is still
  indexed and found by exact word or prefix, but without stemming.
- No typo tolerance.
- The excerpt is built by `ts_headline`, which drops anything in the body
  that looks like a tag.
- Each keystroke, after a short pause, is one request. With the index this
  is cheap at the size of a personal library.
- The list keeps its own sort order while searching. The function returns a
  rank, which the list does not use yet.

## Revisit when

Search needs to tolerate typos, cover several languages properly, or reach
into attachments. `pg_trgm` beside the current index covers the first; the
others are where a dedicated engine starts to earn its place.
