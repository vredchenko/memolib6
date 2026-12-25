# Contributing

memolib6 is a personal project and an experiment. Issues and pull requests
are welcome, but it has one maintainer and no promise of a quick reply. For
anything larger than a fix, open an issue first so we can agree on the
approach before you spend time on it.

The plan and current state are in [TODO.md](TODO.md). Decisions and their
reasons are in [docs/decisions](docs/decisions).

## Setting up

You need:

- [Bun](https://bun.sh) 1.5 or later. The project does not use Node.js or npm.
- Docker or Podman, running. With Podman, enable the Docker-compatible socket
  and point `DOCKER_HOST` at it.

```sh
git clone https://github.com/vredchenko/memolib6.git
cd memolib6
bun install          # also installs the git hooks
bun run db:start     # local Supabase; the first run pulls images and takes a few minutes
cp .env.example .env # then add the publishable key from `bun run db:status`
bun run dev          # the app, on http://127.0.0.1:5601
```

The local stack uses fixed ports:

| What                            | Where                                                     |
| ------------------------------- | --------------------------------------------------------- |
| API (REST, Auth, Storage)       | <http://127.0.0.1:54321>                                  |
| Postgres                        | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Studio, the Supabase dashboard  | <http://127.0.0.1:54323>                                  |
| Mailpit, catches outgoing email | <http://127.0.0.1:54324>                                  |

`bun run db:status` prints the URLs and keys. `bun run db:stop` stops the
stack and keeps its data. On Podman 4.9 `supabase stop` fails to list the
containers; remove them with `podman rm -f $(podman ps -aq --filter
name=_memolib6)` instead, which also keeps the data. A change to
`supabase/config.jsonc` only takes effect after a stop and start.

The demo seed creates a development account, `owner@example.com` with the
password `local-dev-password`, and gives it the demo library. Sign-ups are
open locally, so you can also create accounts from the sign-in page, or with
`bun run owner:create <email> <password>`.

## Everyday commands

| Command             | What it does                                                                     |
| ------------------- | -------------------------------------------------------------------------------- |
| `bun run lint`      | Biome lint and format check                                                      |
| `bun run lint:fix`  | Same, and fixes what it can                                                      |
| `bun run db:reset`  | Rebuilds the local database from the migrations, then loads the demo seed        |
| `bun run db:test`   | Runs the database tests                                                          |
| `bun run db:types`  | Regenerates TypeScript types from the database                                   |
| `bun run typecheck` | TypeScript check of the web app and the UI library                               |
| `bun test`          | Unit tests                                                                       |
| `bun run e2e`       | Browser tests in Chromium and Firefox; needs the stack and `bun run dev` running |
| `bun run test:mcp`  | The MCP server, run as two accounts; needs the stack with the demo seed          |
| `bun run build`     | Production build of the web app                                                  |
| `bun run version`   | Prints the project version; `check` and `bump` are in docs/releasing.md          |
| `bun run storybook` | Storybook for the UI library, on <http://localhost:6601>                         |
| `bun run test:a11y` | Runs every story in a browser with accessibility checks                          |

## Changing the database

The schema is the set of files in `supabase/migrations/`, applied in order.

1. Create a migration: `bunx supabase migration new <name> < /dev/null`.
   The redirect matters in scripts: without a terminal the command waits for
   SQL on standard input.
2. Write the SQL. Do not edit a migration that is already on `main`; add a
   new one.
3. `bun run db:reset` to apply everything from scratch.
4. Add or update tests in `supabase/tests/` and run `bun run db:test`.
5. `bun run db:types` if tables or functions changed, and commit the result.
   CI regenerates the file and fails if it differs from the committed one.

Rules the schema follows:

- **Every table has row-level security enabled** in the migration that
  creates it, with explicit grants. A test fails if one does not.
- **Functions run with the caller's rights.** `security definer` needs a
  comment saying why. Every function sets `search_path = ''` and
  schema-qualifies what it uses.
- **Functions the API should not expose go in the `internal` schema.**
  Everything in `public` is callable over REST.
- **Errors carry a stable code.** Raise with SQLSTATE `P0001`, a readable
  message, and the code in `detail`: `not_found`, `cascade_blocked`,
  `system_immutable`, `cycle_detected`.
- **Operations that touch several rows are functions**, so they are atomic.
  Single-row reads and writes use the generated REST interface.

## Tests

Database rules are tested with [pgTAP](https://pgtap.org) in
`supabase/tests/`. Each file runs in a transaction that is rolled back, and
creates its own fixtures: tests must not depend on the demo seed.

To test what a signed-in user can do, switch role inside the test:

```sql
set local role authenticated;
-- assertions
reset role;
```

Browser tests are Playwright specs in `tests/e2e/`. They run against the app
and local stack you already have running, sign in once, and create their own
data, which they delete again. Search, deep-link and visual specs read the
demo seed, so run them against a database that has it (`bun run db:reset`).
Name a spec `*.xbrowser.spec.ts` to run it in Firefox as well as Chromium;
do that for anything sensitive to layout. The first run needs
`bunx playwright install chromium firefox`.

The same specs can run against the quick-start stack, which serves the app
and the APIs from one address. Take the values from `quickstart/.env`:

```sh
MEMOLIB_E2E_BASE_URL=http://localhost:8600 MEMOLIB_E2E_API_URL=http://localhost:8600 \
MEMOLIB_E2E_KEY=<ANON_KEY> MEMOLIB_E2E_EMAIL=<OWNER_EMAIL> MEMOLIB_E2E_PASSWORD=<OWNER_PASSWORD> \
bunx playwright test
```

A new migration reaches the quick-start stack on its next `up`: the `init`
service applies whatever has not been applied yet.

Visual regression is opt-in, because screenshots only compare against known
content. Reset the database, then run
`MEMOLIB6_VR=1 bunx playwright test visual`. After an intended visual change,
check the diff under `tests/e2e/.results/`, re-record with
`--update-snapshots` and commit the new images. Baselines are per platform
and were recorded on Linux.

Components in `packages/ui` each have a `*.stories.tsx` file. `bun run
test:a11y` runs every story in headless Chromium and checks it with axe; a
violation fails the run. A story's `play` function is where keyboard and
focus behaviour is tested. The run checks one theme, the base theme unless
`STORYBOOK_THEME` is `engineering` or `library`; CI runs all three. The first
run needs `bunx playwright install chromium`.

A browser run started straight after `bun run db:reset` waits in its setup
step for up to half a minute: Storage cannot reach the database for a while
after a reset and answers 544 until it can.

## Style

- Biome formats and lints TypeScript, JSON and CSS. The pre-commit hook runs
  it on staged files.
- SQL is lower case, two-space indent, one clause per line for anything
  longer than a line.
- Comments say why, not what.

## Commits and pull requests

- Branch from `main`; do not commit to it directly.
- Conventional commit subjects: `feat(db): …`, `fix(web): …`, `docs: …`,
  `test: …`, `chore: …`.
- One logical change per pull request. Say what changed and how you checked
  it.
- CI must pass: lint, typecheck, unit tests and the build; the story
  accessibility checks; and the database built from scratch, with its tests,
  the generated-types check and the MCP server's test against the stack. The
  release workflow also runs, without publishing: the version check, the
  changelog and the release build. Browser tests are not run in CI
  ([ADR 0008](docs/decisions/0008-browser-tests-out-of-pull-request-ci.md)):
  run `bun run e2e` yourself before opening a pull request that touches the
  app.

## Versioning and releases

One [SemVer](https://semver.org/) version for the whole project, released
together: the root `package.json` holds it and every workspace package
carries a copy. Change it only with `bun run version bump`; CI fails if the
manifests disagree. Pushing a `vX.Y.Z` tag publishes a GitHub release with
the version's [CHANGELOG.md](CHANGELOG.md) section as its notes; add a line
under Unreleased in the pull request that makes a notable change. How, and
which number to pick: [docs/releasing.md](docs/releasing.md). Agents: never
push a tag or create a release unless asked to (the `release` skill in
`.agents/skills`).

## What not to commit

This repository is public.

- No secrets. `.env` files are ignored; `.env.example` holds names and safe
  local defaults only.
- No real notes or personal data. Seed data is invented.
- The Supabase secret key (service role) bypasses row-level security. It
  belongs in command-line scripts and server environments, never in the web
  app or its build.

## Licence

By contributing you agree that your contribution is licensed under the
[MIT licence](LICENSE).
