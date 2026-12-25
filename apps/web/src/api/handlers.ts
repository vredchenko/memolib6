import { SYSTEM_IDS } from "@/shared";
import { EMPTY_CACHE, type HydrateCache } from "./bootstrap";
import { HYDRATE_QUERY_KEY, queryClient } from "./query-client";
import { remote } from "./remote";
import { removeAssetFiles, uploadAssetFile } from "./storage";
import type { Asset, Dir, Memo, Rel, RelType, Tag } from "./types";
import { MemolibApiError } from "./types";
import type { WireAsset, WireDir, WireMemo, WireRel, WireTag } from "./wire";

const NOW = () => Date.now();

function cache(): HydrateCache {
  return queryClient.getQueryData<HydrateCache>(HYDRATE_QUERY_KEY) ?? EMPTY_CACHE;
}

function update(mutator: (next: HydrateCache) => void): void {
  queryClient.setQueryData<HydrateCache>(HYDRATE_QUERY_KEY, (prev) => {
    const base = prev ?? EMPTY_CACHE;
    const next: HydrateCache = {
      dirs: [...base.dirs],
      memos: [...base.memos],
      tags: [...base.tags],
      assets: [...base.assets],
      rels: [...base.rels],
      version: base.version,
    };
    mutator(next);
    return next;
  });
}

/** Refetch the authoritative hydrate state. Used after permanent-delete /
 *  empty-trash (#69), where the backend ran a hard cascade — simpler and
 *  exact than reimplementing the cascade in the cache. */
function invalidateHydrate(): void {
  void queryClient.invalidateQueries({ queryKey: HYDRATE_QUERY_KEY });
}

function findDir(id: string): Dir {
  const d = cache().dirs.find((x) => x.id === id);
  if (!d) throw new MemolibApiError("not_found", `dir ${id} not found`);
  return d;
}
function findMemo(id: string): Memo {
  const m = cache().memos.find((x) => x.id === id);
  if (!m) throw new MemolibApiError("not_found", `memo ${id} not found`);
  return m;
}
function findTag(id: string): Tag {
  const t = cache().tags.find((x) => x.id === id);
  if (!t) throw new MemolibApiError("not_found", `tag ${id} not found`);
  return t;
}
function findAsset(id: string): Asset {
  const a = cache().assets.find((x) => x.id === id);
  if (!a) throw new MemolibApiError("not_found", `asset ${id} not found`);
  return a;
}

function dirFromWire(w: WireDir, parent: string | null): Dir {
  const d: Dir = {
    kind: "dir",
    id: w.id,
    system: w.system,
    title: w.title,
    parent,
    order: w.order,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
  return w.deletedAt !== undefined ? { ...d, deletedAt: w.deletedAt } : d;
}

function memoFromWire(w: WireMemo, parent: string, pinned: boolean): Memo {
  const m: Memo = {
    kind: "memo",
    id: w.id,
    system: w.system,
    title: w.title,
    body: w.body,
    pinned,
    parent,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
  return w.deletedAt !== undefined ? { ...m, deletedAt: w.deletedAt } : m;
}

function tagFromWire(w: WireTag): Tag {
  const t: Tag = {
    kind: "tag",
    id: w.id,
    system: w.system,
    name: w.name,
    color: w.color,
    description: w.description,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
  return w.deletedAt !== undefined ? { ...t, deletedAt: w.deletedAt } : t;
}

function assetFromWire(w: WireAsset, parent: string): Asset {
  const a: Asset = {
    kind: "asset",
    id: w.id,
    system: w.system,
    name: w.name,
    ext: w.ext,
    size: w.size,
    parent,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
    ...(w.mime !== undefined ? { mime: w.mime } : {}),
  };
  return w.deletedAt !== undefined ? { ...a, deletedAt: w.deletedAt } : a;
}

function relFromWire(w: WireRel): Rel {
  const r: Rel = {
    kind: "rel",
    id: w.id,
    system: w.system,
    type: w.type,
    from: w.from,
    to: w.to,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
  return w.deletedAt !== undefined ? { ...r, deletedAt: w.deletedAt } : r;
}

// ── Dir ──────────────────────────────────────────────────────────────────────
export const dirs = {
  list: (): Dir[] => cache().dirs.filter((d) => !d.deletedAt),
  get: (id: string): Dir => findDir(id),

  async create(input: { title: string; parent: string | null }): Promise<Dir> {
    const order = cache().dirs.filter((d) => d.parent === input.parent).length;
    const created = await remote.dirs.create({
      title: input.title,
      order,
      ...(input.parent !== null ? { parent: input.parent } : {}),
    });
    const d = dirFromWire(created, input.parent);
    update((s) => {
      s.dirs.push(d);
      if (input.parent !== null && !findContainsRel(s, input.parent, d.id)) {
        s.rels.push(synthRel("contains", input.parent, d.id));
      }
    });
    return d;
  },

  async update(id: string, patch: Partial<Pick<Dir, "title" | "order">>): Promise<Dir> {
    const existing = findDir(id);
    const updated = await remote.dirs.patch(id, patch);
    const next = dirFromWire(updated, existing.parent);
    update((s) => {
      const i = s.dirs.findIndex((d) => d.id === id);
      if (i >= 0) s.dirs[i] = next;
    });
    return next;
  },

  async move(id: string, newParent: string | null): Promise<Dir> {
    const existing = findDir(id);
    if (newParent === null) {
      throw new MemolibApiError("validation_failed", "dir parent cannot be null");
    }
    await remote.move(id, newParent);
    const next: Dir = { ...existing, parent: newParent };
    update((s) => {
      const i = s.dirs.findIndex((d) => d.id === id);
      if (i >= 0) s.dirs[i] = next;
      s.rels = s.rels.filter((r) => !(r.type === "contains" && r.to === id));
      s.rels.push(synthRel("contains", newParent, id));
    });
    return next;
  },

  // Soft delete → Trash. Marks deletedAt on the dir + its whole subtree (#69).
  async delete(id: string): Promise<void> {
    findDir(id);
    await remote.trash(id);
    const subtree = collectDescendantIds(id); // includes the dir itself
    const at = NOW();
    const mark = <T extends { id: string; deletedAt?: number }>(x: T): T =>
      subtree.has(x.id) ? { ...x, deletedAt: at } : x;
    update((s) => {
      s.dirs = s.dirs.map(mark);
      s.memos = s.memos.map(mark);
      s.assets = s.assets.map(mark);
    });
  },
  // Permanent delete from Trash (hard cascade on the backend).
  async deletePermanent(id: string): Promise<void> {
    await remote.deletePermanently(id);
    invalidateHydrate();
  },
};

// ── Memo ─────────────────────────────────────────────────────────────────────
export const memos = {
  list: (): Memo[] => cache().memos.filter((m) => !m.deletedAt),
  get: (id: string): Memo => findMemo(id),

  // Hydrate strips memo bodies for size — fetch the full memo on demand.
  async loadBody(id: string): Promise<Memo> {
    const wire = await remote.memos.get(id);
    update((s) => {
      const i = s.memos.findIndex((m) => m.id === id);
      const cur = s.memos[i];
      if (i >= 0 && cur) s.memos[i] = { ...cur, body: wire.body ?? "" };
    });
    return findMemo(id);
  },

  async create(input: { title: string; parent: string; body?: string }): Promise<Memo> {
    const created = await remote.memos.create({
      title: input.title,
      parent: input.parent,
      ...(input.body !== undefined ? { body: input.body } : {}),
    });
    const m = memoFromWire(created, input.parent, false);
    update((s) => {
      s.memos.push(m);
      s.rels.push(synthRel("contains", input.parent, m.id));
    });
    return m;
  },

  async update(id: string, patch: Partial<Pick<Memo, "title" | "body" | "pinned">>): Promise<Memo> {
    const existing = findMemo(id);

    if (patch.pinned !== undefined && patch.pinned !== existing.pinned) {
      if (patch.pinned) {
        await rels.add("tagged_as", id, SYSTEM_IDS.tagPinned);
      } else {
        await rels.remove("tagged_as", id, SYSTEM_IDS.tagPinned);
      }
    }

    const fieldPatch: { title?: string; body?: string } = {};
    if (patch.title !== undefined) fieldPatch.title = patch.title;
    if (patch.body !== undefined) fieldPatch.body = patch.body;

    let next: Memo = existing;
    if (Object.keys(fieldPatch).length > 0) {
      const updated = await remote.memos.patch(id, fieldPatch);
      next = memoFromWire(
        updated,
        existing.parent,
        patch.pinned !== undefined ? patch.pinned : existing.pinned,
      );
    } else if (patch.pinned !== undefined) {
      next = { ...existing, pinned: patch.pinned, updatedAt: NOW() };
    }

    update((s) => {
      const i = s.memos.findIndex((m) => m.id === id);
      if (i >= 0) s.memos[i] = next;
    });
    return next;
  },

  async move(id: string, newParent: string): Promise<Memo> {
    const existing = findMemo(id);
    findDir(newParent);
    await remote.move(id, newParent);
    const next: Memo = { ...existing, parent: newParent };
    update((s) => {
      const i = s.memos.findIndex((m) => m.id === id);
      if (i >= 0) s.memos[i] = next;
      s.rels = s.rels.filter((r) => !(r.type === "contains" && r.to === id));
      s.rels.push(synthRel("contains", newParent, id));
    });
    return next;
  },

  // Soft delete → Trash. Marks the memo + its attached assets deletedAt (#69).
  async delete(id: string): Promise<void> {
    findMemo(id);
    await remote.trash(id);
    const attachedAssetIds = new Set(
      cache()
        .rels.filter((r) => r.type === "attached" && r.to === id)
        .map((r) => r.from),
    );
    const at = NOW();
    update((s) => {
      s.memos = s.memos.map((m) => (m.id === id ? { ...m, deletedAt: at } : m));
      s.assets = s.assets.map((a) => (attachedAssetIds.has(a.id) ? { ...a, deletedAt: at } : a));
    });
  },
  async deletePermanent(id: string): Promise<void> {
    await remote.deletePermanently(id);
    invalidateHydrate();
  },
};

// ── Tag ──────────────────────────────────────────────────────────────────────
export const tags = {
  list: (): Tag[] => cache().tags,
  get: (id: string): Tag => findTag(id),

  async create(input: { name: string; color?: Tag["color"]; description?: string }): Promise<Tag> {
    const created = await remote.tags.create({
      name: input.name,
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    });
    const t = tagFromWire(created);
    update((s) => {
      s.tags.push(t);
    });
    return t;
  },

  async update(
    id: string,
    patch: Partial<Pick<Tag, "name" | "color" | "description">>,
  ): Promise<Tag> {
    findTag(id);
    const updated = await remote.tags.patch(id, patch);
    const next = tagFromWire(updated);
    update((s) => {
      const i = s.tags.findIndex((t) => t.id === id);
      if (i >= 0) s.tags[i] = next;
    });
    return next;
  },

  // Soft delete → Trash. tagged_as rels are kept (#69).
  async delete(id: string): Promise<void> {
    findTag(id);
    await remote.trash(id);
    const at = NOW();
    update((s) => {
      s.tags = s.tags.map((t) => (t.id === id ? { ...t, deletedAt: at } : t));
    });
  },
  async deletePermanent(id: string): Promise<void> {
    await remote.deletePermanently(id);
    invalidateHydrate();
  },
};

// ── Asset ────────────────────────────────────────────────────────────────────
export const assets = {
  list: (): Asset[] => cache().assets,
  get: (id: string): Asset => findAsset(id),

  /**
   * Uploads the file, then registers it as an asset under `parent` and, when
   * `memo` is given, attaches it to that memo. The file goes first because
   * the database refuses an asset row with no stored file behind it.
   */
  async create(input: {
    file: File;
    parent: string;
    name?: string;
    memo?: string;
  }): Promise<Asset> {
    findDir(input.parent);
    const id = crypto.randomUUID();
    await uploadAssetFile(id, input.file);
    let uploaded: WireAsset;
    try {
      uploaded = await remote.assets.create({
        id,
        name: input.name ?? input.file.name,
        parent: input.parent,
        ...(input.memo ? { memo: input.memo } : {}),
      });
    } catch (err) {
      await removeAssetFiles([id]).catch(() => {});
      throw err;
    }
    const a = assetFromWire(uploaded, input.parent);
    // The attachment rel is removed by id when the file is detached, so it
    // needs its real id, not a synthetic one.
    const attached = input.memo ? (await remote.rels.from(id)).map(relFromWire) : [];
    update((s) => {
      s.assets.push(a);
      s.rels.push(synthRel("contains", input.parent, a.id));
      s.rels.push(...attached);
    });
    return a;
  },

  // Soft delete → Trash (#69).
  async delete(id: string): Promise<void> {
    findAsset(id);
    await remote.trash(id);
    const at = NOW();
    update((s) => {
      s.assets = s.assets.map((a) => (a.id === id ? { ...a, deletedAt: at } : a));
    });
  },
  async deletePermanent(id: string): Promise<void> {
    await remote.deletePermanently(id);
    invalidateHydrate();
  },

  async patch(id: string, patch: Partial<Pick<Asset, "name">>): Promise<Asset> {
    const existing = findAsset(id);
    const updated = await remote.assets.patch(id, patch);
    const next = assetFromWire(updated, existing.parent);
    update((s) => {
      const i = s.assets.findIndex((a) => a.id === id);
      if (i >= 0) s.assets[i] = next;
    });
    return next;
  },
};

// ── Rel ──────────────────────────────────────────────────────────────────────
export const rels = {
  list: (): Rel[] => cache().rels,
  list_typed: (type: RelType): Rel[] => cache().rels.filter((r) => r.type === type),

  async add(type: RelType, from: string, to: string): Promise<Rel> {
    const existing = cache().rels.find((r) => r.type === type && r.from === from && r.to === to);
    if (existing) return existing;
    const created = await remote.rels.create({ type, from, to });
    const r = relFromWire(created);
    update((s) => {
      s.rels.push(r);
      if (type === "tagged_as" && to === SYSTEM_IDS.tagPinned) {
        const i = s.memos.findIndex((m) => m.id === from);
        if (i >= 0 && s.memos[i]) s.memos[i] = { ...s.memos[i], pinned: true } as Memo;
      }
    });
    return r;
  },

  async remove(type: RelType, from: string, to: string): Promise<void> {
    const existing = cache().rels.find((r) => r.type === type && r.from === from && r.to === to);
    if (!existing) return;
    await remote.rels.delete(existing.id);
    update((s) => {
      s.rels = s.rels.filter((r) => r.id !== existing.id);
      if (type === "tagged_as" && to === SYSTEM_IDS.tagPinned) {
        const i = s.memos.findIndex((m) => m.id === from);
        if (i >= 0 && s.memos[i]) s.memos[i] = { ...s.memos[i], pinned: false } as Memo;
      }
    });
  },
};

// ── Search ───────────────────────────────────────────────────────────────────
export const search = {
  /** Memos whose title or body matches, from the database's full-text index. */
  memos: (q: string) => remote.searchMemos(q),
};

// ── Trash (#69) ──────────────────────────────────────────────────────────────

export const trash = {
  /** Permanently purge everything in the Trash (no undo). */
  async empty(): Promise<void> {
    await remote.emptyTrash();
    invalidateHydrate();
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

let synthCounter = 0;
function synthRel(type: RelType, from: string, to: string): Rel {
  // Synthetic rel id used when the b/e creates a contains-rel as a side-effect of
  // create/move and we don't get the rel back in the response. Boot-time hydrate
  // overwrites these with the real ids.
  synthCounter += 1;
  return {
    kind: "rel",
    id: `synth-${Date.now()}-${synthCounter}`,
    system: false,
    type,
    from,
    to,
    createdAt: NOW(),
    updatedAt: NOW(),
  };
}

function findContainsRel(s: { rels: Rel[] }, parent: string, child: string): Rel | undefined {
  return s.rels.find((r) => r.type === "contains" && r.from === parent && r.to === child);
}

function collectDescendantIds(rootDirId: string): Set<string> {
  const all = new Set<string>([rootDirId]);
  const c = cache();
  let added = true;
  while (added) {
    added = false;
    for (const d of c.dirs) {
      if (d.parent && all.has(d.parent) && !all.has(d.id)) {
        all.add(d.id);
        added = true;
      }
    }
  }
  for (const m of c.memos) {
    if (all.has(m.parent)) all.add(m.id);
  }
  for (const a of c.assets) {
    if (all.has(a.parent)) all.add(a.id);
  }
  return all;
}
