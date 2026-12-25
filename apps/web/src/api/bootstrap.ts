import { SYSTEM_IDS, setSystemIds } from "@/shared";
import { remote } from "./remote";
import type { Asset, Dir, Memo, Rel, Tag } from "./types";
import type { WireAsset, WireContent, WireDir, WireMemo, WireRel, WireTag } from "./wire";

export interface HydrateCache {
  dirs: Dir[];
  memos: Memo[];
  tags: Tag[];
  assets: Asset[];
  rels: Rel[];
  /** Build version of the app (see vite.config.ts). */
  version: string;
}

let swept = false;

export async function fetchHydrate(): Promise<HydrateCache> {
  const content = await remote.hydrate();
  // Before anything reads the library: which rows are this account's system
  // folders and tags.
  setSystemIds(content.system);
  // Once per page load, in the background: clear out stored files that a
  // failed delete left behind. Nothing waits on it and a failure is harmless.
  if (!swept) {
    swept = true;
    void remote.sweepOrphanFiles().catch(() => {});
  }
  return { ...reshape(content), version: __APP_VERSION__ };
}

export function reshape(content: WireContent): Omit<HydrateCache, "version"> {
  const parentByChild = new Map<string, string>();
  for (const r of content.rels) {
    if (r.type === "contains") parentByChild.set(r.to, r.from);
  }
  const pinnedMemos = new Set<string>();
  for (const r of content.rels) {
    if (r.type === "tagged_as" && r.to === SYSTEM_IDS.tagPinned) pinnedMemos.add(r.from);
  }

  const dirs: Dir[] = content.dirs.map((d: WireDir) =>
    withDeleted<Dir>(
      {
        kind: "dir",
        id: d.id,
        system: d.system,
        title: d.title,
        parent: parentByChild.get(d.id) ?? null,
        order: d.order,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      },
      d.deletedAt,
    ),
  );

  const memos: Memo[] = content.memos.map((m: WireMemo) =>
    withDeleted<Memo>(
      {
        kind: "memo",
        id: m.id,
        system: m.system,
        title: m.title,
        body: m.body,
        pinned: pinnedMemos.has(m.id),
        parent: parentByChild.get(m.id) ?? "",
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      },
      m.deletedAt,
    ),
  );

  const tags: Tag[] = content.tags.map((t: WireTag) =>
    withDeleted<Tag>(
      {
        kind: "tag",
        id: t.id,
        system: t.system,
        name: t.name,
        color: t.color,
        description: t.description,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      },
      t.deletedAt,
    ),
  );

  const assets: Asset[] = content.assets.map((a: WireAsset) =>
    withDeleted<Asset>(
      {
        kind: "asset",
        id: a.id,
        system: a.system,
        name: a.name,
        ext: a.ext,
        size: a.size,
        parent: parentByChild.get(a.id) ?? "",
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
        ...(a.mime !== undefined ? { mime: a.mime } : {}),
      },
      a.deletedAt,
    ),
  );

  const rels: Rel[] = content.rels.map((r: WireRel) =>
    withDeleted<Rel>(
      {
        kind: "rel",
        id: r.id,
        system: r.system,
        type: r.type,
        from: r.from,
        to: r.to,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      },
      r.deletedAt,
    ),
  );

  return { dirs, memos, tags, assets, rels };
}

export const EMPTY_CACHE: HydrateCache = {
  dirs: [],
  memos: [],
  tags: [],
  assets: [],
  rels: [],
  version: "dev",
};

function withDeleted<T extends { deletedAt?: number }>(entity: T, deletedAt?: number): T {
  return deletedAt !== undefined ? { ...entity, deletedAt } : entity;
}
