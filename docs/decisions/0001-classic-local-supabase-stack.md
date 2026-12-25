# ADR 0001: Use the classic local Supabase stack, not the experimental one

- **Date:** 2026-12-24
- **Status:** accepted

## Context

Local development runs Supabase through its CLI (`supabase start`). CLI 3.8.0
offers two ways to do that:

- **Classic stack.** One container per service on fixed, well-known ports
  (API on 54321, Postgres on 54322, Studio on 54323). One project runs at a
  time.
- **Experimental stack** (`supabase stack`). Built for running several local
  projects side by side. Each project gets its own ports from the range
  20000 to 32767 and its own data. Services start on first request and stop
  when idle. It can run in containers or as native processes on the host,
  from archives the CLI downloads into `~/.supabase`.

The CLI advertises the experimental stack on `init` and `start`, so the
choice has to be made deliberately.

## Decision

memolib6 uses the classic stack. `supabase/config.jsonc` keeps its fixed
ports and does not set the experimental stack option.

## Reasons

- **We don't need what it is for.** Its purpose is several local projects at
  once. This repository is one project.
- **It keeps the host clean.** The native runtime installs service binaries
  and state under the home directory. The classic stack keeps everything in
  containers and volumes that `supabase stop` and the container engine manage.
- **It is experimental.** Supabase documents that its flags and output can
  change between releases and that the CLI compatibility promise does not
  cover it. A public repository that others are meant to clone and run should
  not depend on that.
- **It changes how branches behave.** Switching git branches creates or
  resumes a separate local project, so every new branch starts with an empty
  database.
- **Our tooling is unverified on it.** The documentation does not say whether
  pgTAP tests, type generation and image transformations behave the same.
- **Fixed ports are simpler to document.** The README, `.env.example` and CI
  can name the URLs directly.

## Consequences

- Only one classic-stack Supabase project can run on a machine at a time. Stop
  another project's stack before starting this one.
- The first `supabase start` pulls every service image, which took about two
  minutes here. Later starts are quick.
- The classic stack is confirmed working on rootless Podman 4.9 through the
  Docker-compatible socket. Docker itself has not been tried yet.
- CI starts only Postgres (`supabase db start`), which is enough for
  migrations and database tests.

## Revisit when

The experimental stack becomes the default or loses its experimental label,
or we need to run branches of memolib6 side by side.
