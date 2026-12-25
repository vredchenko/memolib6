# ADR 0005: Multi-user by an owner on every row, enforced by policies and by foreign keys

- **Date:** 2026-12-25
- **Status:** accepted

## Context

Stage 1 was a single-owner app: sign-ups were off, and any signed-in user
had full access to every row. Opening sign-ups means the same tables have to
hold many users' libraries without one user ever reaching another's.

Three things in the stage 1 design assumed one user:

- **Policies** were `using (true)` for the `authenticated` role.
- **System rows** (the root and userspace folders, the starred and pinned
  tags) were single shared rows with fixed ids, which the web app held as
  constants.
- **Stored files** were readable by any signed-in user.

## Decision

**An owner on every row.** `entities`, the four content tables and `rels`
get `owner_id`, defaulting to `auth.uid()`, not null, referencing
`auth.users` with `on delete cascade`.

**Two independent layers of isolation.**

1. Row-level security: one policy per table, `owner_id = (select auth.uid())`
   for both reading and writing. Functions keep running with the caller's
   rights, so they are narrowed by the same policies with no change.
2. Foreign keys: the entity registry's key becomes `(id, kind, owner_id)`,
   and every reference to it carries the owner. A content row can only
   register under its own owner, and both ends of a rel must have the rel's
   owner. A cross-owner link is refused by the database even for a role that
   bypasses row-level security. A trigger refuses a change of owner.

**A set of system rows per account.** `dirs` and `tags` get a `system_key`
(`root`, `userspace`, `starred`, `pinned`), unique per owner. A trigger on
`auth.users` creates the four rows when an account is created. `hydrate()`
returns the caller's four ids, and the web app reads them from there instead
of from constants.

**Files follow the uploader.** The policies on `storage.objects` compare the
row's `owner_id`, which Storage sets to the uploader, with the caller. The
object path stays `<asset id>`.

**An account can delete itself.** `delete_account()` removes the caller's row
in `auth.users`; the foreign keys take the library with it. The app removes
the stored files first.

**Existing databases are kept.** The migration gives everything already in a
single-owner database to its oldest account, which keeps the original
fixed-id system rows, and creates system rows for any other accounts.

## Alternatives considered

- **Policies only.** The usual Supabase approach and enough on its own if
  every policy is right. The foreign keys cost three extra columns in two
  constraints and make a whole class of policy mistake harmless, which
  matters most for `rels`, where a row names two other rows.
- **Keep fixed system ids, shared by everyone.** Shared rows that every
  user's rels point at would need policies that let all users read them and
  rels that cross owners, which is exactly what the foreign keys forbid.
- **Derive system ids from the user id** (a v5 UUID of user and key). Keeps
  the ids computable on the client, but the client still has to compute
  them, and a lookup by `system_key` is plainer.
- **A separate schema or database per user.** Strong isolation, but it gives
  up the single REST interface and makes later sharing between users hard.
- **A folder per user in the bucket** (`<user id>/<asset id>`), the pattern
  in Supabase's examples. It needs every existing file moved, which cannot
  be done from a migration. Comparing `owner_id` needs no move.

## Consequences

- Anything that writes without a session (a migration, the seed, a script
  using the secret key) must name the owner or act as one. The seed sets the
  session claims for this.
- `handle_new_user()`, `provision_user()` and `delete_account()` are
  `security definer`. Each says why in a comment, takes no caller-chosen
  account, and is covered by tests.
- If creating the system rows fails, the sign-up fails with it. That is
  intended: an account with no library is worse than no account.
- Sharing between users (stage 3) will need a deliberate exception to both
  layers, most likely a separate table of grants, not a loosening of these.
- The web app keeps the four system ids in a module-level object that is
  filled in when the library loads. It is simple and matches how the code
  already read them, but it is global state; the UI library work in stage 2
  is the time to pass them down properly.
- Sign-ups are open in local development and, by default, in the quick-start
  stack. Email confirmation is off in both, because neither delivers mail.
  A deployment that faces a network needs confirmation, rate limits and
  probably a captcha before sign-ups stay open.
- Checked by 27 database assertions with two accounts, by a browser test
  (sign up, write, switch account, delete account) in Chromium and Firefox,
  and through the Storage API: a second account cannot read, resize, sign,
  overwrite, delete, list or register another's file.

## Revisit when

Sharing is designed, or the service is exposed to the public internet.
