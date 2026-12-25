# memolib VI

Personal knowledge base: nested folders of Markdown notes, tags, file
attachments. Self-hosted web application deployed via docker compose or k8s.

This is the sixth implementation of the same idea. The first five were built
and using a different stack each time and later abandoned.

This one exists to try [Supabase](https://supabase.com) as the
whole backend: Postgres, auth, row-level security and file storage, with no
custom API server in between.

You should probably just use [Joplin](https://joplinapp.org).

## Status

Early, but it runs: create an account, browse folders, write and edit memos,
tag, pin, star, attach files, search titles and bodies, move to Trash and
delete. Each account has its
own private library. The plan is in [TODO.md](TODO.md).

## Stack

- **Backend:** Supabase (Postgres, Auth, Storage), with the schema kept as
  migrations in `supabase/`
- **Frontend:** React 19 single-page app, built with Vite, talking to Supabase
  through `supabase-js`
- **UI:** a component library in `packages/ui`: its own CSS and themes, with
  [Radix](https://www.radix-ui.com/primitives) primitives for menus, tooltips
  and popovers. Its Storybook is published at
  <https://vredchenko.github.io/memolib6/> once the first build on `main` has
  run
- **Tooling:** Bun, TypeScript, Biome, Lefthook, Playwright

## Layout

```
apps/web/        the single-page app
packages/ui/     UI component library, with its Storybook
packages/mcp/    MCP server: lets an AI agent read a library
supabase/        config, migrations, seed data, database tests
quickstart/      compose stack for trying the app
tests/e2e/       browser tests
docs/decisions/  architecture decision records
scripts/         the version command, and creating an account
```

## Try it

You need Docker (or Podman with `docker compose`) and `openssl`.

```sh
./quickstart/setup.sh            # once: generates secrets, prints your login
docker compose -f quickstart/compose.yaml up -d --build
```

Open <http://localhost:8600> and sign in with the email and password that
`setup.sh` printed. They are also in `quickstart/.env`. That account's
library starts with a small set of demo memos. Anyone else who can reach the
page can create an account, with an empty library of their own.

- **Stop:** `docker compose -f quickstart/compose.yaml down`. Your data stays
  in the stack's volumes.
- **Start again from nothing:** add `-v` to that command and delete
  `quickstart/.env`.
- **Empty library:** set `LOAD_DEMO_SEED=false` in `quickstart/.env` before
  the first start.
- **No new accounts:** set `DISABLE_SIGNUP=true` in `quickstart/.env`.
- **Studio**, the Supabase dashboard, is optional: add `--profile studio` to
  the `up` command and open <http://localhost:8601>. It has full access to
  the database and no login, so it listens on localhost only.

This stack is for trying memolib6 on your own machine. It has no TLS and no
email delivery, and is not set up to face a network.

## Developing

You need [Bun](https://bun.sh) and Docker or Podman.

```sh
bun install
bun run db:start                 # local Supabase; the first run pulls images
cp .env.example .env             # then add the publishable key from `bun run db:status`
bun run dev                      # http://127.0.0.1:5601
```

Sign in as `owner@example.com` with the password `local-dev-password`: a
development account that the demo seed creates, with a small demo library.
Or create an account of your own from the sign-in page; it starts empty.
Studio is at <http://127.0.0.1:54323>.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions and how the
database is changed.

## Licence

[MIT](LICENSE)
