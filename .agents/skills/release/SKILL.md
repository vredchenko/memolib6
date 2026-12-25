---
name: release
description: "Bump the memolib6 project version and cut a release: stamp one SemVer into every manifest with `bun run version bump`, check it with `bun run version check`, and, only when the user explicitly asks, tag vX.Y.Z so the release workflow publishes a GitHub release. Use when the user asks to bump the version, prepare or cut a release, tag a version, or asks what the next version should be, or when a release workflow run fails."
---

# release

The procedure is in [docs/releasing.md](../../../docs/releasing.md). Read it
now and follow it; don't improvise another way, and don't copy it here.

## Rules for agents

- **Check for drift first, every time this skill is invoked.** Before
  bumping or tagging, compare the release procedure with the codebase as it
  is now, and fix or report any mismatch before going on:
  - `bun run version check` lists every manifest it found: does that match
    the packages under `apps/` and `packages/` (a new package with a
    manifest but no version, a change to the root's `workspaces` globs)?
  - `.github/workflows/release.yml`: the Bun version matches the other
    workflows and the root `package.json`'s `engines`; the package it builds
    and the file names match the guide; `packages/mcp` still builds with
    `bun run build` and answers `--version`.
  - Things outside the manifests that name a version or a release artefact
    still agree: `packages/mcp/Dockerfile` and
    `.github/workflows/mcp-image.yml`, `quickstart/web.Dockerfile`
    (`MEMOLIB_VERSION`), and `appVersion()` in `apps/web/vite.config.ts`,
    which reads the nearest git tag.
  - `docs/releasing.md`, this skill, CONTRIBUTING's "Versioning and
    releases", and `scripts/version.ts` all describe the same steps.

- **Never push a tag, create a GitHub release, or delete a tag or release
  unless the user explicitly asked for that action in this conversation.** A
  tag push publishes a release. Preparing a version bump on a branch and
  opening a pull request is fine when asked to bump or prepare a release;
  tagging is a separate, explicit request.
- Only change versions with `bun run version bump`. Never hand-edit a
  manifest's version.
- A release needs a CHANGELOG.md section for its version: move the
  Unreleased entries under it as the guide says. Never invent entries; base
  them on the merged pull requests and ask if unsure.
- Run `bun run version bump <to> --dry-run` first and show the user the
  result, with the version you propose and why (the guide's "Choosing the
  version"; while at `0.x`, never propose `1.0.0` yourself).
- Before any tag the user asked for: be on up-to-date `main`, run
  `bun run version check --tag vX.Y.Z`, and confirm the release commit is
  merged.
- After a tag push, watch the `Release` workflow
  (`gh run list --workflow release.yml`, `gh run watch`) and report the
  result with links to the run and the release.
- If the workflow fails, follow the guide's "Recover from a bad tag", and
  ask before deleting anything.
- The repository's rules still apply: no AI attribution in commits, pull
  requests or release notes, and nothing private in them (AGENTS.md).
