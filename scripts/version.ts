// The project version: print it, check every manifest agrees, or change it.
// How and when: docs/releasing.md.
//
//   bun run version                         print the version
//   bun run version check [--tag vX.Y.Z]    every manifest agrees (and matches the tag)
//   bun run version bump <X.Y.Z|major|minor|patch> [--dry-run]
//   bun run version notes [--tag vX.Y.Z]    the release notes, from CHANGELOG.md

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  changelogSection,
  nextVersion,
  problems,
  projectVersion,
  readAll,
  SEMVER,
  stamp,
} from "./lib/release";

const root = join(import.meta.dir, "..");
const [command, ...rest] = process.argv.slice(2);

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** The version a `--tag vX.Y.Z` argument names, if one was given. */
function tagVersion(): string | undefined {
  const at = rest.indexOf("--tag");
  if (at === -1) return undefined;
  const tag = rest[at + 1] ?? "";
  if (!tag.startsWith("v") || !SEMVER.test(tag.slice(1))) fail(`"${tag}" is not a vX.Y.Z tag`);
  return tag.slice(1);
}

switch (command) {
  case undefined:
    console.log(projectVersion(root));
    break;

  case "check": {
    const found = readAll(root);
    const expected = tagVersion();
    for (const f of found) console.log(`${(f.version ?? "(none)").padEnd(10)} ${f.rel}`);
    const wrong = problems(found, expected);
    if (wrong.length > 0) fail(wrong.join("\n"));
    console.log(`ok: ${found.length} manifests at ${expected ?? found[0]?.version}`);
    break;
  }

  case "bump": {
    const to = rest.find((arg) => !arg.startsWith("--"));
    if (!to) fail("usage: bun run version bump <X.Y.Z|major|minor|patch> [--dry-run]");
    const dryRun = rest.includes("--dry-run");
    const current = projectVersion(root);
    let next: string;
    try {
      next = nextVersion(current, to);
    } catch (error) {
      fail((error as Error).message);
    }
    const changes = stamp(root, next, dryRun);
    console.log(`${current} -> ${next}${dryRun ? " (dry run, nothing written)" : ""}`);
    for (const change of changes) console.log(`  ${change.rel} (was ${change.from ?? "unset"})`);
    if (dryRun || changes.length === 0) break;
    // bun.lock records each workspace member's version.
    const install = Bun.spawnSync(["bun", "install", "--lockfile-only"], {
      cwd: root,
      stdio: ["ignore", "ignore", "inherit"],
    });
    if (install.exitCode !== 0) fail("bun install --lockfile-only failed; bun.lock is stale");
    console.log("  bun.lock");
    console.log("Nothing is committed or tagged. Next: CHANGELOG.md, then docs/releasing.md.");
    break;
  }

  case "notes": {
    const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
    const tagged = tagVersion();
    const version = tagged ?? projectVersion(root);
    // A tag must have its own section. Between releases the notes so far are
    // under Unreleased.
    const notes =
      changelogSection(changelog, version) ||
      (tagged ? "" : changelogSection(changelog, "Unreleased"));
    if (!notes) {
      fail(
        tagged
          ? `CHANGELOG.md has no entries under "## [${version}]"`
          : `CHANGELOG.md has no entries under "## [${version}]" or "## [Unreleased]"`,
      );
    }
    console.log(notes);
    break;
  }

  default:
    fail(`unknown command "${command}"; see the top of scripts/version.ts`);
}
