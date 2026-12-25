import { describe, expect, test } from "bun:test";
import { type Tree, TreeIndex } from "../src/tree";

const at = "2026-01-01T00:00:00Z";
const row = { owner_id: "o", system: false, created_at: at, updated_at: at, deleted_at: null };

const dir = (id: string, title: string, extra: object = {}) =>
  ({
    ...row,
    id,
    title,
    kind: "dir",
    sort_order: 0,
    system_key: null,
    ...extra,
  }) as Tree["dirs"][0];
const memo = (id: string, title: string, extra: object = {}) =>
  ({ ...row, id, title, kind: "memo", ...extra }) as Tree["memos"][0];
const tag = (id: string, name: string, extra: object = {}) =>
  ({
    ...row,
    id,
    name,
    kind: "tag",
    description: "",
    color: {},
    system_key: null,
    ...extra,
  }) as Tree["tags"][0];
const rel = (type: string, from_id: string, to_id: string) =>
  ({ ...row, id: `${from_id}>${to_id}`, type, from_id, to_id }) as unknown as Tree["rels"][0];

// root > top > Kitchen > Baking > "Flatbread"; "Loose" at the top; one memo in the Trash.
const tree: Tree = {
  system: { root: "root", userspace: "top", tagStarred: "t-star", tagPinned: "t-pin" },
  dirs: [
    dir("root", "root", { system: true, system_key: "root" }),
    dir("top", "memolib userspace", { system: true, system_key: "userspace" }),
    dir("kitchen", "Kitchen", { sort_order: 2 }),
    dir("garden", "Garden", { sort_order: 1 }),
    dir("baking", "Baking"),
    dir("gone", "Old folder", { deleted_at: at }),
  ],
  memos: [
    memo("flatbread", "Flatbread"),
    memo("loose", "Loose"),
    memo("binned", "Binned", { deleted_at: at }),
  ],
  tags: [
    tag("t-pin", "Pinned", { system: true, system_key: "pinned" }),
    tag("t-star", "Starred", { system: true, system_key: "starred" }),
    tag("t-recipe", "recipe"),
  ],
  assets: [
    {
      ...row,
      id: "photo",
      name: "photo.jpg",
      ext: "jpg",
      kind: "asset",
      mime: "image/jpeg",
      size: 9,
    },
  ],
  rels: [
    rel("contains", "root", "top"),
    rel("contains", "top", "kitchen"),
    rel("contains", "top", "garden"),
    rel("contains", "top", "gone"),
    rel("contains", "kitchen", "baking"),
    rel("contains", "baking", "flatbread"),
    rel("contains", "top", "loose"),
    rel("contains", "top", "binned"),
    rel("tagged_as", "flatbread", "t-recipe"),
    rel("tagged_as", "flatbread", "t-pin"),
    rel("tagged_as", "binned", "t-recipe"),
    rel("attached", "photo", "flatbread"),
  ],
};

describe("TreeIndex", () => {
  const index = new TreeIndex(tree);

  test("a memo carries its folder path, without the system folders, and its tags", () => {
    expect(index.memo("flatbread")).toEqual({
      id: "flatbread",
      title: "Flatbread",
      path: ["Kitchen", "Baking"],
      tags: ["Pinned", "recipe"],
      updatedAt: at,
    });
    expect(index.memo("loose")?.path).toEqual([]);
  });

  test("the top of the library lists folders in their order, then memos; nothing trashed", () => {
    const top = index.folder(index.topFolderId);
    expect(top?.folder.title).toBe("Library");
    expect(top?.folders.map((f) => f.title)).toEqual(["Garden", "Kitchen"]);
    expect(top?.memos.map((m) => m.title)).toEqual(["Loose"]);
  });

  test("the root folder, a trashed folder and an unknown id are not folders", () => {
    expect(index.folder("root")).toBeUndefined();
    expect(index.folder("gone")).toBeUndefined();
    expect(index.folder("nope")).toBeUndefined();
  });

  test("a trashed memo does not exist", () => {
    expect(index.hasMemo("binned")).toBe(false);
    expect(index.memo("binned")).toBeUndefined();
  });

  test("tags count only memos that are not trashed", () => {
    expect(index.listTags().map((t) => [t.name, t.memoCount, t.system])).toEqual([
      ["Pinned", 1, true],
      ["recipe", 1, false],
      ["Starred", 0, true],
    ]);
  });

  test("a tag is found by name in any case, or by id", () => {
    expect(index.memosTagged("RECIPE")?.memos.map((m) => m.id)).toEqual(["flatbread"]);
    expect(index.memosTagged("t-pin")?.tag.name).toBe("Pinned");
    expect(index.memosTagged("nope")).toBeUndefined();
  });

  test("attachments are listed by name", () => {
    expect(index.attachmentsOf("flatbread")).toEqual([
      { id: "photo", name: "photo.jpg", mime: "image/jpeg", size: 9 },
    ]);
  });
});
