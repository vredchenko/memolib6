import { SYSTEM_IDS } from "@/shared";
import type { Dir } from "../api/types";

/**
 * Ordered ancestor-dir titles for a dir id, root-most first, excluding the
 * internal root/userspace containers. Pure walk over the in-memory dir set —
 * no fetch. Defensive against cycles.
 */
export function dirPath(dirs: Dir[], dirId: string | null | undefined): string[] {
  if (!dirId) return [];
  const byId = new Map(dirs.map((d) => [d.id, d]));
  const out: string[] = [];
  const seen = new Set<string>();
  let cur: string | null | undefined = dirId;
  while (cur && cur !== SYSTEM_IDS.userspace && cur !== SYSTEM_IDS.root) {
    if (seen.has(cur)) break;
    seen.add(cur);
    const d = byId.get(cur);
    if (!d) break;
    out.unshift(d.title);
    cur = d.parent;
  }
  return out;
}
