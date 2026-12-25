import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { fetchHydrate, type HydrateCache } from "./bootstrap";
import {
  assets as realAssets,
  dirs as realDirs,
  memos as realMemos,
  rels as realRels,
  search as realSearch,
  tags as realTags,
  trash as realTrash,
} from "./handlers";
import { HYDRATE_QUERY_KEY } from "./query-client";
import type { Asset, Dir, Memo, Rel, RelType, Tag } from "./types";

function useCache(): HydrateCache | undefined {
  return useQuery({ queryKey: HYDRATE_QUERY_KEY, queryFn: fetchHydrate }).data;
}

export function useHydrated(): boolean {
  return useQuery({ queryKey: HYDRATE_QUERY_KEY, queryFn: fetchHydrate }).isSuccess;
}

/** Build version of the app. */
export function useVersion(): string {
  return useCache()?.version ?? "dev";
}

export function useDirs(): Dir[] {
  const cache = useCache();
  return useMemo(() => cache?.dirs.filter((d) => !d.deletedAt) ?? [], [cache]);
}

export function useDir(id: string | null | undefined): Dir | null {
  const cache = useCache();
  return useMemo(
    () => (id && cache ? (cache.dirs.find((d) => d.id === id) ?? null) : null),
    [cache, id],
  );
}

export function useMemos(): Memo[] {
  const cache = useCache();
  return useMemo(() => cache?.memos.filter((m) => !m.deletedAt) ?? [], [cache]);
}

export function useMemo_(id: string | null | undefined): Memo | null {
  const cache = useCache();
  return useMemo(
    () => (id && cache ? (cache.memos.find((m) => m.id === id) ?? null) : null),
    [cache, id],
  );
}

/**
 * Lazy-load a memo's full body when its id is selected. Hydrate strips bodies
 * for size, so we fetch on demand and merge into the cache.
 */
export function useEnsureMemoBody(id: string | null | undefined): void {
  useEffect(() => {
    if (!id) return;
    void realMemos.loadBody(id).catch(() => {
      // Swallow — failure surfaces in the UI as an empty body, which the
      // existing draft sync handles gracefully.
    });
  }, [id]);
}

export function useTags(): Tag[] {
  const cache = useCache();
  return useMemo(() => cache?.tags.filter((t) => !t.deletedAt) ?? EMPTY_TAGS, [cache]);
}

export function useAssets(): Asset[] {
  const cache = useCache();
  return useMemo(() => cache?.assets.filter((a) => !a.deletedAt) ?? EMPTY_ASSETS, [cache]);
}

// ── Trash (soft-deleted) selectors (#69) ─────────────────────────────────────
export function useTrashedDirs(): Dir[] {
  const cache = useCache();
  return useMemo(() => cache?.dirs.filter((d) => d.deletedAt) ?? [], [cache]);
}
export function useTrashedMemos(): Memo[] {
  const cache = useCache();
  return useMemo(() => cache?.memos.filter((m) => m.deletedAt) ?? [], [cache]);
}
export function useTrashedTags(): Tag[] {
  const cache = useCache();
  return useMemo(() => cache?.tags.filter((t) => t.deletedAt) ?? [], [cache]);
}
export function useTrashedAssets(): Asset[] {
  const cache = useCache();
  return useMemo(() => cache?.assets.filter((a) => a.deletedAt) ?? [], [cache]);
}
/** Total count of items in the Trash (sidebar badge). */
export function useTrashCount(): number {
  const cache = useCache();
  return useMemo(() => {
    if (!cache) return 0;
    const n = (arr: { deletedAt?: number }[]) => arr.filter((x) => x.deletedAt).length;
    return n(cache.dirs) + n(cache.memos) + n(cache.tags) + n(cache.assets);
  }, [cache]);
}

export function useRels(): Rel[] {
  return useCache()?.rels ?? EMPTY_RELS;
}

export function useRelsByType(type: RelType): Rel[] {
  const cache = useCache();
  return useMemo(() => cache?.rels.filter((r) => r.type === type) ?? [], [cache, type]);
}

const EMPTY_TAGS: Tag[] = [];
const EMPTY_ASSETS: Asset[] = [];
const EMPTY_RELS: Rel[] = [];

// ── Mutations (async — call directly, query cache updates trigger re-renders) ─

export const api = {
  dirs: realDirs,
  memos: realMemos,
  tags: realTags,
  assets: realAssets,
  rels: realRels,
  search: realSearch,
  trash: realTrash,
};
