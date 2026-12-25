# ADR 0002: Rels reference an entity registry table

- **Date:** 2026-12-24
- **Status:** accepted

## Context

memolib's data model has four content types (`dir`, `memo`, `tag`, `asset`)
and one edge type, `rel`, that joins any two of them: a folder contains a
memo, a memo is tagged with a tag, an asset is attached to a memo. Stage 1
ports this model unchanged so the web app needs no structural change.

In memolib v1 the store was CouchDB and a rel held two bare ids. Nothing in
the database checked that the ids existed or were the right kind; the API
server did that in code, and removed a deleted entity's rels by hand.

In Postgres a foreign key points at one table. A rel's ends can each be in
any of four tables, so a plain foreign key cannot express them.

## Options

- **Loose ids with triggers.** Keep `from_id` and `to_id` as plain columns
  and write triggers that look the ids up in all four tables and clean up
  after deletes. No extra table, but every guarantee is hand-written and a
  missed case leaves dangling rels.
- **One column per target table.** `from_dir_id`, `from_memo_id` and so on,
  with a check that exactly one is set. Real foreign keys, but eight nullable
  columns, and the shape no longer matches what the web app expects.
- **Drop rels.** A `parent_id` column, a `memo_id` on assets and a join table
  for tags. The most conventional relational design, and the right one for a
  rewrite, but it is a different data model and forces changes across the web
  app. Not a stage 1 port.
- **An entity registry (chosen).** A table `entities (id, kind)` with one row
  per content row. Each content table and both ends of `rels` reference it.

## Decision

Every content row has a matching row in `public.entities`, created and
removed by triggers on the content tables. `rels` stores `from_id`,
`from_kind`, `to_id` and `to_kind`, with composite foreign keys to
`entities (id, kind)` that cascade on delete. Callers supply only the ids; a
trigger fills in the kinds.

## Consequences

- A rel cannot point at something that does not exist, and deleting any
  content row removes its rels in the same transaction, with no application
  code.
- Because the kinds are columns on `rels`, the rules for which kinds each rel
  type may join are an ordinary check constraint.
- "One parent per entity" is a partial unique index. Folder cycles are
  rejected by a trigger that walks up the tree.
- `entities` is read-only through the API. Its two maintenance functions run
  with the owner's rights for that reason; they are the only such functions
  in the schema.
- Every insert and delete of a content row costs one extra row in the
  registry. At the size of a personal library this does not matter.
- Listing a folder's children or a memo's tags is a join through `rels`,
  where a parent column would be a direct lookup. The indexes on
  `(from_id, type)` and `(to_id, type)` cover these.

## Revisit when

The web app is no longer tied to the v1 shape. At that point replacing
`contains` with a parent column is worth considering on its own merits.
