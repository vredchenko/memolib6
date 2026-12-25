# memolib6 development plan

memolib is a personal knowledge base: nested folders of Markdown memos, tags,
file attachments, and a Trash. This is its sixth implementation. The fifth
(v1.11.1, archived) ran a Bun + Hono API over CouchDB and S3 storage, with a
React 19 single-page app. memolib6 keeps the app and replaces the backend with
[Supabase](https://supabase.com).

The work is in three stages. Stage 1 is planned in detail; stages 2 and 3 are
outlines that get detailed when we reach them.

## Principles

- **No custom API server.** The browser talks to Supabase directly through
  `supabase-js`. Postgres constraints, functions and row-level security do the
  work the old API did.
- **Database changes are migrations.** Nothing is changed by hand in a
  dashboard. The schema in the repo is the schema.
- **Types are generated, not written.** TypeScript types come from the
  database, and CI fails if they drift.
- **No external assets.** Fonts, icons and scripts are bundled; nothing loads
  from a CDN.
- **Nothing private in the repo.** No real memo content, secrets or private
  hostnames. Seed data is synthetic.
- **One command to run it.** Anyone can clone the repo and bring the whole
  stack up locally.

## Stage 1: feature parity

Goal: everything memolib v1.11.1 does, running on Supabase, reusing the
existing data model and web UI with as little rewritten as possible. Single
owner; sign-ups off.

### 1.1 Scaffold

- [x] Bun workspace: `apps/web` (the SPA) and `supabase/` (config,
      migrations, seed, tests). `packages/ui` is added in stage 2.
- [x] `supabase init`; pin the CLI version; confirm the local stack runs under
      the container runtime in use (confirmed on rootless Podman 4.9; Docker
      not yet tried)
- [x] Biome for lint and format, Lefthook for git hooks, TypeScript base config
- [x] `.env.example`, `.gitignore`, README with what this is and how to run it
- [x] Logo and favicon: keep the blue four-spines "library" icon from
      memolib v1 (a stock Lucide icon) for now
- [x] CI on GitHub Actions: lint, typecheck, unit tests and the build; the
      database built from scratch with its tests

### 1.2 Schema

The model is ported as it stands, so the web UI needs no structural change.

- [x] Tables `dirs`, `memos`, `tags`, `assets`, each with `id`, `system`,
      `created_at`, `updated_at`, `deleted_at`
- [x] Table `rels` with `type` (`contains`, `tagged_as`, `attached`), `from_id`,
      `to_id`; check constraints for which entity kinds each type may join
- [x] `rels` references a shared `entities` registry table, so both ends are
      real foreign keys (ADR 0002)
- [x] Uniqueness: one `contains` parent per entity; no duplicate rels
- [x] Trigger: reject circular folder nesting
- [x] Trigger: system entities cannot be changed or deleted
- [x] `updated_at` maintained by trigger
- [x] Indexes for the lookups the UI makes (children of a folder, memos by
      tag, attachments of a memo, trashed items)
- [x] Seed migration for system content (root folder, Pinned and Starred tags)
      with the same fixed ids the UI references
- [x] A test that the system ids in the seed match the constants in the web
      app, since they now live in two places
- [x] Synthetic demo seed: five folders, twelve memos, four tags; no attachments
      in the seed, since a file cannot be seeded from SQL

### 1.3 Database functions

These replace the old API's multi-step operations. Each runs in one
transaction, with the caller's rights.

- [x] `hydrate()`: the whole content tree in one call, memo bodies omitted
- [x] `create_dir()` and `create_memo()`: a new item and its link to the
      parent folder, written together
- [x] `trash(id)`: soft delete, cascading through a folder's contents and a
      memo's attachments; blocked if anything inside is a system entity
- [x] `delete_permanently(id)` and `empty_trash()`: hard delete with the same
      cascade, removing rels
- [x] Removing Storage objects on permanent delete: done by the web app
      after the database call, because Storage does not allow deleting files
      from SQL
- [x] `create_asset()`: metadata read from the stored file, parent link and
      optional attachment to a memo
- [x] `move_entity(id, new_parent)`: re-parent with the cycle check
- [x] Plain reads and writes (rename, edit body, tag, untag) go through the
      generated REST interface with no function
- [x] Helpers kept out of the API in an `internal` schema
- [x] pgTAP tests for all of the above (27 assertions), and an end-to-end
      check through the REST API as a signed-in user

### 1.4 Auth and row-level security

- [x] Email and password login; sign-ups disabled
- [x] Owner account created by a setup script (`bun run owner:create`)
- [x] Row-level security enabled on every table from the first migration
- [x] Stage 1 policy: any signed-in user has full access; anonymous has none
- [x] Functions run with the caller's rights, not elevated ones, unless there
      is a written reason
- [x] pgTAP tests: anonymous sees nothing; signed-in sees everything; system
      entities are immutable; cascade and cycle rules hold (60 assertions)

### 1.5 Web UI port

- [x] Copy the SPA over: React 19, TanStack Router and Query, Zustand,
      CodeMirror editor, Markdown preview, three themes
- [x] Generate database types into the workspace (`bun run db:types`)
- [x] Replace the data layer: `supabase-js` in place of the generated API
      client, keeping the function signatures the feature code already calls
- [x] Login screen and session handling; sign out under Settings, About
- [x] Remove what no longer applies: build info and changelog endpoints,
      OpenAPI client generation, API links in the status bar
- [x] Optimistic cache updates kept as they were
- [x] Typecheck, unit tests and a production build, locally and in CI
- [x] Browser test for the life of a memo (create, edit, reload, pin, trash,
      delete for good), passing in Chromium and Firefox
- [x] Attachments: upload, display and thumbnails, done with Storage (1.6)
- [x] Folders, drag and drop, tags, search and settings exercised in a
      browser (1.7)
- [ ] The main JavaScript chunk is 726 kB (the editor and the Markdown
      renderer are already separate chunks); find what else can be split out

### 1.6 Storage

- [x] Private bucket for asset blobs, with policies matching the table policy
- [x] Upload, download and delete through `supabase-js`
- [x] Display without long-lived URLs: images fetched with the session token,
      60-second signed links only for "open in new tab" and the PDF preview
      ([ADR 0003](docs/decisions/0003-private-assets-without-long-lived-urls.md))
- [x] Thumbnails through Supabase image transformations, replacing imagor
- [x] Storage objects removed when an asset is permanently deleted
- [x] Upload size limit set deliberately: 50 MiB, on the bucket and in
      `config.jsonc` (the old API hit a 128 MB default)
- [x] pgTAP tests (13 assertions) and a browser test in Chromium and Firefox
- [x] If removing the stored file fails after the rows are deleted, the file
      is orphaned; the app sweeps files with no asset row (older than an
      hour) each time it loads
- [ ] Thumbnails load when mounted, not when scrolled into view
- [x] PDF preview, Markdown-embedded attachments, drop upload and the All
      attachments view exercised in a browser (1.7)

### 1.7 Parity check

- [x] Browser tests for the feature list, each against the real database:
      memo lifecycle; folders (create, rename, nest, drag a memo in, trash
      with contents, delete for good); tags and stars; search; deep links to a
      memo, a folder and settings; every settings tab and theme persistence;
      attachments (picker and drop upload, thumbnails, lightbox, PDF preview,
      Markdown embed, All attachments view, grid layout guard)
- [x] All of them run in Chromium and Firefox
- [x] Visual regression spec ported, opt-in (`MEMOLIB6_VR=1`), with baselines
      for nine surfaces recorded against the demo seed on Linux
- [ ] v1's screenshot "design tour" was not ported: it relied on attributes
      v1 had already removed, and the visual spec covers the same surfaces
- [ ] Not covered by a test: dragging a folder onto a folder, the note-card
      context menu, keyboard shortcuts, bulk actions in All attachments,
      renaming an attachment, the tag editor panel
- [ ] Browser tests are not run in CI; postponed until after stage 3
      ([ADR 0008](docs/decisions/0008-browser-tests-out-of-pull-request-ci.md))
- [ ] Carried over from v1 as they were, to decide in stage 2: the app still
      calls itself "memolib"; Settings has a mock Sync tab and a disabled
      Import / Export tab; the status bar counts the two system tags

### 1.8 Public quick start

- [x] `quickstart/setup.sh` then `docker compose up` brings up Supabase,
      applies migrations, loads the demo seed, creates the owner account and
      serves the app at <http://localhost:8600>
- [x] Based on the official self-hosted Supabase compose setup, trimmed to
      the services memolib6 uses; one Caddy server as gateway and web server
      ([ADR 0004](docs/decisions/0004-quick-start-gateway.md))
- [x] Secrets generated on first run into `quickstart/.env`, never committed
- [x] Studio available behind an optional compose profile, localhost only
- [x] Starting again is safe: migrations are tracked, the seed loads once
- [x] Tested from a from-scratch copy of the tree, and with the functional
      browser tests in Chromium
- [ ] Tested on rootless Podman only; try Docker
- [ ] Test from a real clone once the repository has commits
- [ ] Not in CI: a job that builds the stack and checks it serves the app;
      postponed until after stage 3
      ([ADR 0008](docs/decisions/0008-browser-tests-out-of-pull-request-ci.md))
- [ ] The web image is built locally; publish it so no build is needed

## Stage 2: presentable and feature-complete

- [x] **UI library.** `packages/ui` holds the tokens, the three themes and
      the sixteen components, each with its own prefixed CSS file and
      stories. Storybook runs accessibility checks on every story in all three
      themes; CI fails on a violation and publishes the Storybook to GitHub
      Pages.
  - [x] The app's own layout CSS is one file per feature, beside the
        feature's components; unused rules from v1 were dropped
  - [ ] Accessibility checks cover the components, not the app's pages
- [x] **UI dependency decision.** Radix primitives with our own CSS
      ([ADR 0006](docs/decisions/0006-ui-library-on-radix-primitives.md)).
      Menu, tooltip, confirmation and segmented control are on Radix; the menu
      now works from the keyboard.
- [x] **Multi-user.** Open sign-ups (a setting in the quick-start stack), an
      owner on every row, isolation by policies and by foreign keys, a set of
      system folders and tags per account, per-uploader file access, and
      "Delete account"
      ([ADR 0005](docs/decisions/0005-multi-user-ownership.md)).
  - [ ] Before facing a network: email confirmation, password reset, rate
        limits, captcha
  - [ ] View state kept in the browser (open folders, last view) is not
        cleared when a different account signs in on the same browser
- [x] **App name.** The UI says "memolib6".
- [x] **Search.** Full-text search over memo titles and bodies with
      Postgres text search: an expression index, a `search_memos()` function
      that runs as the caller, ranked results and an excerpt with the match
      highlighted in the note list
      ([ADR 0007](docs/decisions/0007-search-with-postgres-full-text.md)).
  - [ ] English only: stemming and stop words are English
  - [ ] Results keep the list's sort order; there is no "best match" order
  - [ ] Attachment names and contents are not searched
- [x] **CI hardening.** On every pull request the database is built from
      the migrations from scratch, the database tests run (policies
      included), and the generated types are regenerated and compared with
      the committed file. Browser tests and the quick-start stack are left
      out of CI for now; see "After stage 3"
      ([ADR 0008](docs/decisions/0008-browser-tests-out-of-pull-request-ci.md)).
- [x] **Agent interface, read-only.** memolib6's own MCP server in
      `packages/mcp`: a local process that signs in as a user and reaches the
      library through `supabase-js`, so the same policies apply to the agent.
      Tools to search, read a memo, list a folder, list tags and list the
      memos under a tag. CI runs it as two accounts against the stack
      ([ADR 0009](docs/decisions/0009-mcp-server-acts-as-a-user.md)).
  - [ ] Every tool but `read_memo` loads the whole tree with `hydrate()`;
        fine for a personal library, wasteful for a large one
  - [ ] Attachments are named, not served; the Trash is not reachable
  - [ ] Not published. The release workflow builds its npm package and
        attaches it to the GitHub release; a second workflow builds its
        container image, by hand only. Publishing to npm and pushing the
        image are still to set up
        ([ADR 0010](docs/decisions/0010-one-library-of-operations-several-front-ends.md))
  - [ ] Not tried against the quick-start stack
- [x] **Versioning and releases.** One semantic version for everything
      together (web app, UI library, MCP server and, later, the command-line
      client), in every manifest; `bun run version` checks and changes it. A
      `vX.Y.Z` tag publishes a GitHub release with the CHANGELOG.md section
      as its notes and the MCP server's npm package attached
      ([docs/releasing.md](docs/releasing.md)).
  - [ ] No release has been cut; the manifests say 0.0.0 and the first will
        be 0.1.0
  - [ ] A release pushes nothing to a registry: not the MCP server to npm,
        nor its image or the web app's to a container registry
  - [ ] The quick-start web image does not carry the project version
- [ ] **Eval.** A fixed set of questions about a corpus, answered by an agent
      with and without the tools, scored and reported.

## Stage 3: extras

- [ ] Sharing: publish a memo by public link; share with another user
- [ ] Semantic search with `pgvector`
- [ ] Live updates across tabs and devices with Realtime
- [ ] Memo version history
- [ ] Command-line client: a second front end over the operations the MCP
      server uses, moved to a shared package at that point; the home for
      import, export and converting a memo to HTML or PDF
      ([ADR 0010](docs/decisions/0010-one-library-of-operations-several-front-ends.md))
- [ ] Import and export (Markdown folders, Joplin), in the command-line
      client
- [ ] Asset metadata: word counts, image dimensions, PDF page counts
- [ ] Agent interface, writing: MCP tools to create and edit memos, tag,
      move and trash, offered only when turned on by a setting; decide
      whether read-only is also enforced in Postgres
      ([ADR 0009](docs/decisions/0009-mcp-server-acts-as-a-user.md))

## After stage 3

Postponed until the UI has settled
([ADR 0008](docs/decisions/0008-browser-tests-out-of-pull-request-ci.md)).

- [ ] Browser tests in CI: only when `apps/web`, `packages/ui`, `supabase` or
      `tests/e2e` change; Chromium on pull requests, Firefox and the visual
      checks nightly or on `main`; against the Supabase CLI stack
- [ ] Quick-start stack in CI: a separate job, weekly and when `quickstart/`
      changes, that builds the stack and checks the app answers and a login
      succeeds

## Open questions

- Whether memo bodies stay out of `hydrate()` and load on demand, as in v1,
  or whether Postgres makes loading them up front cheap enough.
