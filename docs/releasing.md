# Cut a release

The whole project has one [SemVer](https://semver.org/spec/v2.0.0.html)
version and is released together: the web app, the UI library, the MCP
server and whatever joins them all carry the same `X.Y.Z`. The root
`package.json` holds it; `bun run version` prints it.

Manifests are discovered, not listed (`manifests()` in
`scripts/lib/release.ts`): the root `package.json`, then the `package.json`
of every workspace member (the root's `workspaces` globs). A new package
needs no registration, but its manifest must carry a `version` field at the
project version or the check fails. `bun run version check` lists what it
found.

## The changelog

[CHANGELOG.md](../CHANGELOG.md)
([Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format) is the
release notes: the workflow publishes the version's section as the GitHub
release's notes, and refuses a version with no entries. Add a line under
`## [Unreleased]`, in the pull request that makes the change, for anything a
reader of the release page would care about (Added, Changed, Fixed,
Removed). Skip pure refactors and CI changes.

## Steps

1. Pick the version (see below). Preview:
   `bun run version bump <X.Y.Z|major|minor|patch> --dry-run`.
2. On a branch from up-to-date `main`: `bun run version bump <X.Y.Z>`. It
   writes every manifest and refreshes `bun.lock`. It never commits or tags.
3. In CHANGELOG.md, rename `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD`
   (today), add a fresh empty `## [Unreleased]` above it, and update the
   links at the foot of the file: `[Unreleased]` compares the new tag with
   `HEAD`, and the new version gets a link of its own.
4. `bun run version check`, then commit as `chore: release X.Y.Z`, open a
   pull request, merge it.
5. Tag the merge on `main` and push the tag:

   ```sh
   git switch main && git pull
   bun run version check --tag vX.Y.Z
   git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z
   ```
6. Watch the `Release` workflow in the Actions tab. When it is green the
   release is at <https://github.com/vredchenko/memolib6/releases>.

## Choosing the version

Decided by the kind of change since the last tag, not its size.

While the version is `0.x` (now), nothing is stable and nobody depends on
us:

- **Minor** (`0.3.0` → `0.4.0`): anything new, or anything breaking (a
  migration that changes what existing data means, a changed database
  function, MCP tool or setting).
- **Patch** (`0.3.0` → `0.3.1`): fixes, dependency bumps, docs, tooling
  only.
- **Major** stays `0`. Going to `1.0.0` is a deliberate decision, made by
  the project owner, when there is something whose contracts we promise to
  keep.

From `1.0.0` on: major for breaking changes, minor for additions, patch for
fixes.

The first release is `0.1.0`. Until then the manifests say `0.0.0`.

## What the workflow does

`.github/workflows/release.yml`, on a pushed `v*.*.*` tag:

1. Checks every manifest equals the tag (`bun run version check --tag`). A
   mismatch stops it.
2. Takes the version's section of CHANGELOG.md as the release notes
   (`bun run version notes --tag`). No entries stops it.
3. Runs the unit tests (`bun test`).
4. Builds the MCP server's npm package, `memolib6-mcp-X.Y.Z.tgz`, and checks
   that the bundle inside it, run under Node, prints the version.
5. Writes `SHA256SUMS`.
6. Creates the GitHub release for the tag with those notes, and attaches
   the package and the checksums.

On every pull request, steps 1 to 5 run without the tag and nothing is
published; between releases the notes are taken from Unreleased. A manual
run from the Actions tab does the same.

Verify a download: `sha256sum -c SHA256SUMS`.

What a release does not do yet: publish the MCP server to the npm registry,
push its container image or the web app's, or deploy anything. The web app
shows the nearest tag as its version when it is built from a git checkout.

## Recover from a bad tag

- **The workflow failed before publishing** (version mismatch, test or
  build failure): nothing was released. Delete the tag, fix it on a pull
  request, tag again:

  ```sh
  git push origin :refs/tags/vX.Y.Z && git tag -d vX.Y.Z
  ```
- **A wrong release was published:** do not reuse the version; fix forward
  with the next patch release. Say so in the bad one's notes, or mark it a
  pre-release (`gh release edit vX.Y.Z --prerelease`). Delete it
  (`gh release delete vX.Y.Z --cleanup-tag`) only if it is minutes old and
  nobody can have downloaded it.
- **Tagged the wrong commit:** if it published, fix forward as above; if
  not, delete the tag and tag the right commit.
