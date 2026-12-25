/**
 * The project version. One SemVer for the whole repository, every part
 * released together (docs/releasing.md). The root package.json is the source
 * of truth; every workspace member's package.json carries a copy, stamped by
 * `bun run version bump` and checked by `bun run version check`. The release
 * workflow runs the check on every pull request, and against the tag.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";

/**
 * Every manifest carrying the project version, relative to the repository
 * root, root first. Discovered from the root's `workspaces` globs, not
 * listed, so a new package cannot be missed. A member without a `version`
 * field fails the check.
 */
export function manifests(root: string): string[] {
  const workspaces: string[] =
    JSON.parse(readFileSync(join(root, "package.json"), "utf8")).workspaces ?? [];
  const found = new Set<string>();
  for (const pattern of workspaces) {
    for (const rel of new Glob(`${pattern}/package.json`).scanSync({ cwd: root })) found.add(rel);
  }
  return ["package.json", ...[...found].sort()];
}

/** Plain X.Y.Z. No pre-release or build suffixes until they are needed. */
export const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

// The line is rewritten in place, not re-serialised, so each file keeps its
// formatting. The first "version" key in a package.json is its own.
const VERSION_LINE = /^(\s*"version"\s*:\s*")([^"]*)(")/m;

export function readVersion(text: string): string | undefined {
  return text.match(VERSION_LINE)?.[2];
}

export function writeVersion(text: string, rel: string, version: string): string {
  if (!VERSION_LINE.test(text)) throw new Error(`${rel}: no version field to stamp; add one first`);
  return text.replace(VERSION_LINE, `$1${version}$3`);
}

/** `major`, `minor`, `patch` or an explicit X.Y.Z, applied to `current`. */
export function nextVersion(current: string, to: string): string {
  if (SEMVER.test(to)) return to;
  const m = current.match(SEMVER);
  if (!m) throw new Error(`current version "${current}" is not X.Y.Z`);
  const [major, minor, patch] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (to === "major") return `${major + 1}.0.0`;
  if (to === "minor") return `${major}.${minor + 1}.0`;
  if (to === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`"${to}" is not major, minor, patch or X.Y.Z`);
}

export interface Found {
  rel: string;
  version: string | undefined;
}

export function readAll(root: string): Found[] {
  return manifests(root).map((rel) => ({
    rel,
    version: readVersion(readFileSync(join(root, rel), "utf8")),
  }));
}

/** The project version: the root package.json's. */
export function projectVersion(root: string): string {
  const version = readAll(root)[0]?.version;
  if (!version) throw new Error("package.json has no version");
  return version;
}

/** Problems, one line each; none means every manifest is at `expected` (default: the root's). */
export function problems(found: Found[], expected?: string): string[] {
  const want = expected ?? found[0]?.version;
  const out: string[] = [];
  if (!want || !SEMVER.test(want)) out.push(`project version "${want}" is not X.Y.Z`);
  for (const f of found) {
    if (f.version === undefined) out.push(`${f.rel}: no version field`);
    else if (f.version !== want) out.push(`${f.rel} is ${f.version}, expected ${want}`);
  }
  return out;
}

/** Sets every manifest to `version`. Returns the changes; writes nothing if `dryRun`. */
export function stamp(
  root: string,
  version: string,
  dryRun = false,
): { rel: string; from: string | undefined }[] {
  // Every manifest is read and checked before any is written, so a manifest
  // without a version field leaves the others untouched.
  const planned = manifests(root).map((rel) => {
    const path = join(root, rel);
    const text = readFileSync(path, "utf8");
    return { rel, path, from: readVersion(text), next: writeVersion(text, rel, version) };
  });
  const changes = planned.filter((p) => p.from !== version);
  if (!dryRun) for (const change of changes) writeFileSync(change.path, change.next);
  return changes.map(({ rel, from }) => ({ rel, from }));
}

/**
 * The entries under one heading of CHANGELOG.md (`0.2.0`, or `Unreleased`),
 * without the heading and without the link definitions at the foot of the
 * file. Empty when the section is missing or has no entries.
 */
export function changelogSection(changelog: string, heading: string): string {
  const lines = changelog.split("\n");
  const start = lines.findIndex((line) => line.startsWith(`## [${heading}]`));
  if (start === -1) return "";
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## [") || /^\[[^\]]+\]: /.test(line)) break;
    body.push(line);
  }
  const text = body.join("\n").trim();
  // Sub-headings with nothing under them are not entries.
  return /^(?!###)\S/m.test(text) ? text : "";
}
