import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  changelogSection,
  manifests,
  nextVersion,
  problems,
  readAll,
  readVersion,
  stamp,
  writeVersion,
} from "./release";

function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "memolib6-release-"));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(join(root, rel, ".."), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}

const root = () =>
  repo({
    "package.json":
      '{\n  "name": "x",\n  "version": "0.2.0",\n  "workspaces": ["apps/*", "packages/*"]\n}\n',
    "apps/web/package.json":
      '{\n  "name": "web",\n  "version": "0.2.0",\n  "dependencies": { "a": "1" }\n}\n',
    "packages/ui/package.json": '{ "name": "ui",\n  "version": "0.1.0" }\n',
    "packages/bare/package.json": '{ "name": "bare" }\n',
    "packages/not-a-package/README.md": "",
  });

describe("manifests", () => {
  test("the root, then every workspace member with a package.json", () => {
    expect(manifests(root())).toEqual([
      "package.json",
      "apps/web/package.json",
      "packages/bare/package.json",
      "packages/ui/package.json",
    ]);
  });
});

describe("problems", () => {
  test("names each manifest that disagrees or has no version", () => {
    expect(problems(readAll(root()))).toEqual([
      "packages/bare/package.json: no version field",
      "packages/ui/package.json is 0.1.0, expected 0.2.0",
    ]);
  });

  test("checks against a tag's version when given one", () => {
    const found = [{ rel: "package.json", version: "0.2.0" }];
    expect(problems(found)).toEqual([]);
    expect(problems(found, "0.3.0")).toEqual(["package.json is 0.2.0, expected 0.3.0"]);
  });

  test("a version that is not X.Y.Z is a problem", () => {
    expect(problems([{ rel: "package.json", version: "1.0" }])).toEqual([
      'project version "1.0" is not X.Y.Z',
    ]);
  });
});

describe("nextVersion", () => {
  test("bumps by part, or takes an explicit version", () => {
    expect(nextVersion("0.3.4", "patch")).toBe("0.3.5");
    expect(nextVersion("0.3.4", "minor")).toBe("0.4.0");
    expect(nextVersion("0.3.4", "major")).toBe("1.0.0");
    expect(nextVersion("0.3.4", "2.0.0")).toBe("2.0.0");
    expect(() => nextVersion("0.3.4", "next")).toThrow();
  });
});

describe("stamp", () => {
  test("rewrites the version line only, and reports what changed", () => {
    const text = '{\n  "version": "0.1.0",\n  "dependencies": { "version": "9.9.9" }\n}\n';
    expect(writeVersion(text, "x", "0.2.0")).toBe(text.replace("0.1.0", "0.2.0"));
    expect(readVersion(text)).toBe("0.1.0");
  });

  test("refuses a manifest with no version field, before writing anything", () => {
    const dir = root();
    expect(() => stamp(dir, "0.3.0")).toThrow(/packages\/bare\/package.json: no version field/);
    expect(readAll(dir)[0]?.version).toBe("0.2.0");
  });

  test("a dry run writes nothing", () => {
    const dir = repo({
      "package.json": '{\n  "version": "0.1.0",\n  "workspaces": ["packages/*"]\n}',
      "packages/a/package.json": '{\n  "version": "0.1.0"\n}',
    });
    expect(stamp(dir, "0.2.0", true)).toHaveLength(2);
    expect(readFileSync(join(dir, "package.json"), "utf8")).toContain("0.1.0");
    expect(stamp(dir, "0.2.0")).toHaveLength(2);
    expect(readAll(dir).map((f) => f.version)).toEqual(["0.2.0", "0.2.0"]);
  });
});

describe("changelogSection", () => {
  const changelog = [
    "# Changelog",
    "",
    "## [Unreleased]",
    "",
    "### Added",
    "",
    "## [0.2.0] - 2027-01-02",
    "",
    "### Added",
    "",
    "- A thing.",
    "",
    "### Fixed",
    "",
    "- Another.",
    "",
    "## [0.1.0] - 2027-01-01",
    "",
    "- First.",
    "",
    "[Unreleased]: https://example.org/compare/v0.2.0...HEAD",
  ].join("\n");

  test("a version's entries, without its heading or the next section", () => {
    expect(changelogSection(changelog, "0.2.0")).toBe(
      "### Added\n\n- A thing.\n\n### Fixed\n\n- Another.",
    );
  });

  test("the last section stops at the link definitions", () => {
    expect(changelogSection(changelog, "0.1.0")).toBe("- First.");
  });

  test("headings with nothing under them are not entries; nor is a missing section", () => {
    expect(changelogSection(changelog, "Unreleased")).toBe("");
    expect(changelogSection(changelog, "9.9.9")).toBe("");
  });
});
