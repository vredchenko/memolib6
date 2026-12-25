# Instructions for coding agents

memolib6 is a personal knowledge base built on Supabase. Read
[README.md](README.md) for what it is and [TODO.md](TODO.md) for the plan and
current stage.

## Attribution

Do not add AI or Claude Code attribution anywhere:

- no `Co-Authored-By` trailers in commit messages;
- no "Generated with Claude Code" lines, robot emoji or similar in commit
  messages, pull request descriptions, issues or comments.

The README already says how the project is built. That is enough.

## Git

- Do not commit or push unless asked to.
- Work on a branch, not on `main`.
- Conventional commit subjects: `feat(web): …`, `fix(db): …`, `docs: …`.

## Versions and releases

- One version for the whole project. Change it only with
  `bun run version bump`, never by editing a manifest.
- A notable change adds a line under Unreleased in
  [CHANGELOG.md](CHANGELOG.md), in the same pull request.
- Never push a tag, create a release, or delete either unless asked to in
  so many words. A pushed tag publishes a release.
- The procedure is [docs/releasing.md](docs/releasing.md); the `release`
  skill in `.agents/skills` holds the rules for agents.

## This repository is public

- Never commit secrets, real memo content, personal data or private
  hostnames. Seed data is synthetic.
- `.env` files stay untracked; `.env.example` holds names and safe defaults
  only.

## Tooling

- **Bun**, not Node.js or npm: `bun install`, `bun run`, `bun test`, `bunx`.
  The lockfile is `bun.lock`.
- TypeScript everywhere. Biome for lint and format. Lefthook for git hooks.
- Vite builds the web app. Playwright runs end-to-end tests in Chromium and
  Firefox.

## Architecture rules

- **No custom API server.** The web app talks to Supabase through
  `supabase-js`. Logic that must be atomic or trusted goes in Postgres
  functions, constraints and triggers.
- **No long-lived URLs to stored files.** Images are fetched with the
  session token (`useAssetUrl`); a signed link is made only when the user
  opens a file, and lasts 60 seconds. Never make the bucket public. See
  [ADR 0003](docs/decisions/0003-private-assets-without-long-lived-urls.md).
- **Schema changes are migrations** in `supabase/migrations/`. Never change
  the database by hand and leave the repo behind. Do not edit a migration
  that has been merged; add a new one.
- **Row-level security is on for every table**, from the migration that
  creates it. A table without policies is a bug.
- **Database types are generated**, not hand-written. Regenerate them after
  any schema change.
- **The service role key never reaches the browser.** It bypasses row-level
  security.
- **No external assets.** Fonts, icons and scripts are bundled. Nothing loads
  from a CDN at build time or runtime.

## Database conventions

- Functions run with the caller's rights and set `search_path = ''`.
  `security definer` needs a comment saying why.
- Anything in `public` is callable over REST. Helpers go in the `internal`
  schema.
- Raise errors with SQLSTATE `P0001`, a readable message, and a stable code
  in `detail` (`not_found`, `cascade_blocked`, `system_immutable`,
  `cycle_detected`).
- Every row has an owner and every table a policy on `owner_id`. A new
  table gets both, plus an `owner_id` in any foreign key to `entities`, and
  a two-account test. Code that writes without a session must name the
  owner. See [ADR 0005](docs/decisions/0005-multi-user-ownership.md).
- Operations that touch several rows are functions. Single-row reads and
  writes use the REST interface.
- When running the Supabase CLI without a terminal, redirect standard input
  (`< /dev/null`). `supabase migration new` otherwise waits for SQL on it.
- Full detail is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Decisions

Significant decisions are recorded in `docs/decisions/` as numbered ADRs.
Add one when you make a choice a later reader would otherwise have to
reverse-engineer.

## Testing

- Database rules (policies, cascades, constraints) are tested with pgTAP in
  `supabase/tests/`.
- UI layout is checked in Firefox as well as Chromium.
- Browser automation written to verify a change is kept as a Playwright spec.

## UI conventions

- Components live in `packages/ui` and are imported from `@memolib6/ui`. Each
  has its own CSS file, with class names prefixed `m6-`, and a stories file.
  App code does not use `m6-` classes directly; it uses the component.
- Menus, tooltips, popovers and other controls with keyboard or focus
  behaviour are built on Radix primitives, not written by hand
  ([ADR 0006](docs/decisions/0006-ui-library-on-radix-primitives.md)).
- A feature's own styles are in `apps/web/src/features/<name>/<name>.css`.
  Styles shared by several views are in `apps/web/src/styles/`. The import
  order in `styles/index.css` is the cascade order.
- Colours come from tokens. Text on a solid accent or danger fill uses
  `--on-accent` or `--on-danger`, never a literal `white`.
- Every story passes the accessibility checks in all three themes.
- No modal dialogs; use non-modal surfaces.
- No `title`-attribute tooltips; use the tooltip component.
- Sizes for type, spacing and containers are in `rem`. Borders, radii,
  shadows and icon sizes are in `px`.
