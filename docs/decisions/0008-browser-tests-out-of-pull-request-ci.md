# ADR 0008: Browser tests and the quick-start check stay out of pull-request CI for now

- **Date:** 2026-12-25
- **Status:** accepted

## Context

CI runs lint, typecheck, unit tests, the build, the story accessibility
checks, and the database built from scratch with its tests. Three checks were
planned on top of that, under "CI hardening":

- **The browser tests.** 41 Playwright tests in Chromium and Firefox, plus
  opt-in visual baselines. They need the Supabase stack running, the app
  served and the browsers installed.
- **The quick-start stack.** Build `quickstart/compose.yaml` from scratch and
  check it works. Its purpose is different: that the "Try it" instructions in
  the README still do what they say.
- **A type-drift check.** Regenerate `database.types.ts` from the migrations
  and fail if it differs from the committed file.

The UI is expected to change a lot through stages 2 and 3. Run on every pull
request, the browser suite would mostly produce baselines to re-record and
flaky runs to chase, and every pull request would wait for it. The cost of
runner time is not the concern, since GitHub Actions is free for public
repositories. Wait time and noise are.

## Options

- **Run everything on every pull request now.** The most coverage. Minutes
  added to each pull request, and a suite that fails for reasons unrelated to
  the change while the UI is still moving.
- **Run the browser tests from a git hook.** Nothing added to CI. The tests
  need the stack and the dev server running and take minutes, so a pre-commit
  or pre-push hook would be skipped with `--no-verify` and check nothing.
- **Add the cheap check now and postpone the heavy ones (chosen).**

## Decision

The type-drift check is in CI now. The `database` job already has the stack
up with every migration applied, so the check adds a few seconds.

Browser tests in CI are postponed until after stage 3, when the UI has
settled. Until then they are run by hand, with `bun run e2e`, before opening
a pull request that touches the app.

When they do go in:

- they run only when `apps/web`, `packages/ui`, `supabase` or `tests/e2e`
  change;
- pull requests run Chromium only; Firefox and the visual checks run nightly
  or on `main`;
- they run against the Supabase CLI stack (`supabase start`), as the
  `database` job does, not against the compose stack.

The quick-start check, when it is added, is a separate job. It runs weekly
and when `quickstart/` changes, never on an ordinary pull request. It builds
the stack and confirms that the app answers and a login succeeds; it does not
run the browser suite.

## Consequences

- Pull-request CI stays at about a minute.
- A schema change cannot merge without its regenerated types.
- A UI regression can reach `main` if nobody runs the browser suite by hand.
- The quick start can stop working unnoticed until the scheduled job exists.
- Visual baselines stay per platform and recorded locally, so they are not
  yet known to match what a CI runner renders.

## Revisit when

Stage 3 is done, or sooner if the UI stops changing from one pull request to
the next, or if a regression that the browser suite would have caught
reaches `main`.
