// The library as `hydrate()` returns it, and the questions the tools ask of
// it. Everything here is plain data in, plain data out: no network.

import type { Database } from "./database";

type Tables = Database["public"]["Tables"];
type DirRow = Tables["dirs"]["Row"];
type MemoRow = Omit<Tables["memos"]["Row"], "body">;
type TagRow = Tables["tags"]["Row"];
type AssetRow = Tables["assets"]["Row"];
type RelRow = Tables["rels"]["Row"];

/** What `hydrate()` returns: every row the caller may see, memo bodies left out. */
export interface Tree {
  system: { root: string; userspace: string; tagStarred: string; tagPinned: string };
  dirs: DirRow[];
  memos: MemoRow[];
  tags: TagRow[];
  assets: AssetRow[];
  rels: RelRow[];
}

export interface FolderSummary {
  id: string;
  title: string;
  /** Folder titles from the top of the library down to this folder. */
  path: string[];
}

export interface MemoSummary {
  id: string;
  title: string;
  /** Titles of the folders the memo sits in, outermost first. */
  path: string[];
  tags: string[];
  updatedAt: string;
}

export interface TagSummary {
  id: string;
  name: string;
  description: string;
  /** True for Pinned and Starred, which every library has. */
  system: boolean;
  memoCount: number;
}

export interface AttachmentSummary {
  id: string;
  name: string;
  mime: string | null;
  size: number;
}

export interface FolderListing {
  folder: FolderSummary;
  folders: FolderSummary[];
  memos: MemoSummary[];
}

/**
 * Lookups over one snapshot of the library. Trashed items are left out
 * throughout: to the tools, a memo in the Trash does not exist.
 */
export class TreeIndex {
  private readonly dirs = new Map<string, DirRow>();
  private readonly memos = new Map<string, MemoRow>();
  private readonly tags = new Map<string, TagRow>();
  private readonly assets = new Map<string, AssetRow>();
  private readonly parentOf = new Map<string, string>();
  private readonly childrenOf = new Map<string, string[]>();
  private readonly tagsOf = new Map<string, string[]>();
  private readonly taggedBy = new Map<string, string[]>();
  private readonly attachedTo = new Map<string, string[]>();

  constructor(private readonly tree: Tree) {
    for (const d of tree.dirs) if (!d.deleted_at) this.dirs.set(d.id, d);
    for (const m of tree.memos) if (!m.deleted_at) this.memos.set(m.id, m);
    for (const t of tree.tags) if (!t.deleted_at) this.tags.set(t.id, t);
    for (const a of tree.assets) if (!a.deleted_at) this.assets.set(a.id, a);
    for (const r of tree.rels) {
      if (r.type === "contains") {
        this.parentOf.set(r.to_id, r.from_id);
        push(this.childrenOf, r.from_id, r.to_id);
      } else if (r.type === "tagged_as") {
        push(this.tagsOf, r.from_id, r.to_id);
        push(this.taggedBy, r.to_id, r.from_id);
      } else {
        push(this.attachedTo, r.to_id, r.from_id);
      }
    }
  }

  /** The folder the user's own folders and memos hang from. */
  get topFolderId(): string {
    return this.tree.system.userspace;
  }

  hasMemo(id: string): boolean {
    return this.memos.has(id);
  }

  /**
   * Folder titles from the top of the library down to the parent of `id`.
   * The two system folders above the user's own are not part of a path.
   */
  pathTo(id: string): string[] {
    const path: string[] = [];
    const seen = new Set<string>();
    let at = this.parentOf.get(id);
    while (at && !seen.has(at)) {
      seen.add(at);
      const dir = this.dirs.get(at);
      if (!dir || dir.system) break;
      path.unshift(dir.title);
      at = this.parentOf.get(at);
    }
    return path;
  }

  tagNamesOf(id: string): string[] {
    return (this.tagsOf.get(id) ?? [])
      .map((tagId) => this.tags.get(tagId)?.name)
      .filter((name): name is string => name !== undefined)
      .sort(byText);
  }

  memo(id: string): MemoSummary | undefined {
    const m = this.memos.get(id);
    if (!m) return undefined;
    return {
      id: m.id,
      title: m.title,
      path: this.pathTo(m.id),
      tags: this.tagNamesOf(m.id),
      updatedAt: m.updated_at,
    };
  }

  attachmentsOf(memoId: string): AttachmentSummary[] {
    return (this.attachedTo.get(memoId) ?? [])
      .map((assetId) => this.assets.get(assetId))
      .filter((a): a is AssetRow => a !== undefined)
      .map((a) => ({ id: a.id, name: a.name, mime: a.mime, size: a.size }))
      .sort((a, b) => byText(a.name, b.name));
  }

  /** The contents of one folder; `undefined` when there is no such folder. */
  folder(id: string): FolderListing | undefined {
    const dir = this.dirs.get(id);
    // The root above the user's top folder is plumbing, not a place.
    if (!dir || id === this.tree.system.root) return undefined;
    const children = this.childrenOf.get(id) ?? [];
    const folders = children
      .map((childId) => this.dirs.get(childId))
      .filter((d): d is DirRow => d !== undefined)
      .sort((a, b) => a.sort_order - b.sort_order || byText(a.title, b.title))
      .map((d) => this.folderSummary(d));
    const memos = children
      .map((childId) => this.memo(childId))
      .filter((m): m is MemoSummary => m !== undefined)
      .sort((a, b) => byText(a.title, b.title));
    return { folder: this.folderSummary(dir), folders, memos };
  }

  listTags(): TagSummary[] {
    return [...this.tags.values()]
      .map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        system: t.system,
        memoCount: (this.taggedBy.get(t.id) ?? []).filter((id) => this.memos.has(id)).length,
      }))
      .sort((a, b) => byText(a.name, b.name));
  }

  /**
   * Memos carrying a tag, given the tag's id or its name in any letter case;
   * `undefined` when there is no such tag.
   */
  memosTagged(tag: string): { tag: TagSummary; memos: MemoSummary[] } | undefined {
    const wanted = tag.trim().toLowerCase();
    const found = this.listTags().find((t) => t.id === wanted || t.name.toLowerCase() === wanted);
    if (!found) return undefined;
    const memos = (this.taggedBy.get(found.id) ?? [])
      .map((id) => this.memo(id))
      .filter((m): m is MemoSummary => m !== undefined)
      .sort((a, b) => byText(a.title, b.title));
    return { tag: found, memos };
  }

  private folderSummary(d: DirRow): FolderSummary {
    return {
      id: d.id,
      title: d.id === this.tree.system.userspace ? "Library" : d.title,
      path: this.pathTo(d.id),
    };
  }
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

const byText = (a: string, b: string): number => a.localeCompare(b, "en", { sensitivity: "base" });
