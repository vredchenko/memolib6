import { Kbd, Select, Tooltip } from "@memolib6/ui";
import { useCallback, useMemo, useState } from "react";
import { SYSTEM_IDS } from "@/shared";
import { api, useDirs, useMemos, useRels, useTags } from "../../api/client";
import type { Dir } from "../../api/types";
import { useSelectedMemoId, useView } from "../../app/nav";
import { useUiStore } from "../../store/ui";
import { NoteCard } from "./NoteCard";
import { useMemoSearch } from "./useMemoSearch";

type SortKey = "updated" | "created" | "title";

export function NoteList() {
  const memos = useMemos();
  const tags = useTags();
  const rels = useRels();
  const dirs = useDirs();
  const view = useView();
  const search = useUiStore((s) => s.search);
  const hits = useMemoSearch(search);
  const selectedMemoId = useSelectedMemoId();
  const selectMemo = useUiStore((s) => s.selectMemo);
  const setView = useUiStore((s) => s.setView);
  const openCtxMenu = useUiStore((s) => s.openCtxMenu);
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);
  const [sort, setSort] = useState<SortKey>("updated");

  const tagsByMemo = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const r of rels) {
      if (r.type === "tagged_as") {
        const list = m.get(r.from) ?? [];
        list.push(r.to);
        m.set(r.from, list);
      }
    }
    return m;
  }, [rels]);

  const starredSet = useMemo(
    () =>
      new Set(
        rels
          .filter((r) => r.type === "tagged_as" && r.to === SYSTEM_IDS.tagStarred)
          .map((r) => r.from),
      ),
    [rels],
  );

  const attachmentCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rels) {
      if (r.type === "attached") m.set(r.to, (m.get(r.to) ?? 0) + 1);
    }
    return m;
  }, [rels]);

  const dirById = useMemo(() => {
    const m = new Map<string, Dir>();
    for (const d of dirs) m.set(d.id, d);
    return m;
  }, [dirs]);

  // Titles from the memo's parent up to (but excluding) the implicit userspace/root nodes.
  const dirPath = useCallback(
    (dirId: string): string[] => {
      const out: string[] = [];
      const seen = new Set<string>();
      let cur: string | null = dirId;
      while (cur && !seen.has(cur)) {
        seen.add(cur);
        if (cur === SYSTEM_IDS.userspace || cur === SYSTEM_IDS.root) break;
        const d = dirById.get(cur);
        if (!d) break;
        out.unshift(d.title);
        cur = d.parent;
      }
      return out;
    },
    [dirById],
  );

  const list = useMemo(() => {
    let pool = memos;
    if (view.kind === "folder" && view.id) {
      // Include descendant folders
      const descendantIds = new Set<string>([view.id]);
      const allDirs = api.dirs.list();
      let added = true;
      while (added) {
        added = false;
        for (const d of allDirs) {
          if (d.parent && descendantIds.has(d.parent) && !descendantIds.has(d.id)) {
            descendantIds.add(d.id);
            added = true;
          }
        }
      }
      pool = pool.filter((m) => descendantIds.has(m.parent));
    } else if (view.kind === "tag" && view.id) {
      const memoIds = new Set(
        rels.filter((r) => r.type === "tagged_as" && r.to === view.id).map((r) => r.from),
      );
      pool = pool.filter((m) => memoIds.has(m.id));
    } else if (view.kind === "pinned") {
      pool = pool.filter((m) => m.pinned);
    } else if (view.kind === "starred") {
      pool = pool.filter((m) => starredSet.has(m.id));
    }

    if (search.trim()) {
      // Titles and tags are matched here, on what is already loaded, so
      // any part of a word matches at once. Bodies are not loaded with the
      // list; they are matched by the database's full-text index (`hits`).
      const q = search.trim().toLowerCase();
      pool = pool.filter(
        (m) =>
          hits?.has(m.id) ||
          m.title.toLowerCase().includes(q) ||
          (tagsByMemo.get(m.id) ?? []).some((tid) =>
            tags
              .find((t) => t.id === tid)
              ?.name.toLowerCase()
              .includes(q),
          ),
      );
    }

    return [...pool].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sort === "created") return b.createdAt - a.createdAt;
      if (sort === "title") return (a.title || "Untitled").localeCompare(b.title || "Untitled");
      return b.updatedAt - a.updatedAt;
    });
  }, [memos, view, search, hits, rels, tagsByMemo, tags, starredSet, sort]);

  const handleContext = (e: React.MouseEvent, memoId: string) => {
    e.preventDefault();
    const memo = memos.find((m) => m.id === memoId);
    if (!memo) return;
    openCtxMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        {
          label: memo.pinned ? "Unpin" : "Pin",
          onSelect: () => api.memos.update(memoId, { pinned: !memo.pinned }),
        },
        { separator: true },
        {
          label: "Delete…",
          danger: true,
          onSelect: () =>
            ask({
              title: "Move to Trash?",
              body: `"${memo.title}" will be moved to the Trash.`,
              confirmLabel: "Move to Trash",
              onConfirm: () => {
                api.memos
                  .delete(memoId)
                  .then(() => {
                    if (selectedMemoId === memoId) selectMemo(null);
                  })
                  .catch((err) => toast((err as Error).message, "error"));
              },
            }),
        },
      ],
    });
  };

  return (
    <div className="pane">
      <div className="pane-header">
        <span className="title">
          {view.kind === "all"
            ? "All notes"
            : view.kind === "pinned"
              ? "Pinned"
              : view.kind === "starred"
                ? "Starred"
                : view.kind === "folder"
                  ? (api.dirs.get(view.id ?? "")?.title ?? "Folder")
                  : view.kind === "tag"
                    ? `#${api.tags.get(view.id ?? "")?.name ?? "tag"}`
                    : ""}
        </span>
        <Tooltip label="Sort notes">
          <Select
            className="note-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            <option value="updated">Edited</option>
            <option value="created">Created</option>
            <option value="title">Title</option>
          </Select>
        </Tooltip>
        <span className="pane-count">{list.length}</span>
      </div>
      <div className="pane-body">
        {list.length === 0 ? (
          <div className="empty">
            <h3>No notes</h3>
            <p>
              Create one with <Kbd>⌘N</Kbd>
            </p>
          </div>
        ) : (
          list.map((m) => (
            <NoteCard
              key={m.id}
              memo={m}
              tags={(tagsByMemo.get(m.id) ?? [])
                .map((tid) => tags.find((t) => t.id === tid))
                .filter((t): t is NonNullable<typeof t> => Boolean(t))
                .filter((t) => !t.system)}
              starred={starredSet.has(m.id)}
              attachmentCount={attachmentCount.get(m.id) ?? 0}
              snippet={search.trim() ? hits?.get(m.id) : undefined}
              {...(view.kind === "tag"
                ? {
                    parent: {
                      label: dirById.get(m.parent)?.title ?? "—",
                      path: dirPath(m.parent).join(" / ") || "—",
                      onOpen: () => setView({ kind: "folder", id: m.parent }),
                    },
                  }
                : {})}
              selected={m.id === selectedMemoId}
              onSelect={() => selectMemo(m.id)}
              onContextMenu={(e) => handleContext(e, m.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
