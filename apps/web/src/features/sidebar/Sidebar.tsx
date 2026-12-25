import { IconButton } from "@memolib6/ui";
import {
  FileText,
  Folder,
  FolderOpen,
  Inbox,
  Pin,
  Plus,
  Star,
  Tag as TagIcon,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { SYSTEM_IDS } from "@/shared";
import {
  api,
  useAssets,
  useDirs,
  useMemos,
  useRels,
  useTags,
  useTrashCount,
} from "../../api/client";
import type { Dir } from "../../api/types";
import { navOpenMemoInView, useSelectedMemoId, useView } from "../../app/nav";
import { useUiStore } from "../../store/ui";
import { TreeRow } from "./TreeRow";

interface FlatNode {
  dir: Dir;
  depth: number;
  hasChildren: boolean;
}

function flatten(dirs: Dir[], openFolders: Set<string>): FlatNode[] {
  const byParent = new Map<string | null, Dir[]>();
  for (const d of dirs) {
    const list = byParent.get(d.parent) ?? [];
    list.push(d);
    byParent.set(d.parent, list);
  }
  for (const [, list] of byParent) {
    list.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  }

  // Render the userspace's children as the visible tree (skip the implicit root + userspace nodes).
  const out: FlatNode[] = [];
  function walk(parentId: string | null, depth: number) {
    const kids = byParent.get(parentId) ?? [];
    for (const d of kids) {
      const hasChildren = (byParent.get(d.id)?.length ?? 0) > 0;
      out.push({ dir: d, depth, hasChildren });
      if (openFolders.has(d.id) && hasChildren) walk(d.id, depth + 1);
    }
  }
  walk(SYSTEM_IDS.userspace, 0);
  return out;
}

export function Sidebar() {
  const dirs = useDirs();
  const memos = useMemos();
  const tags = useTags();
  const rels = useRels();
  const assets = useAssets();
  const trashCount = useTrashCount();
  const view = useView();
  const setView = useUiStore((s) => s.setView);
  const selectedMemoId = useSelectedMemoId();
  const openFolders = useUiStore((s) => s.openFolders);
  const toggleFolder = useUiStore((s) => s.toggleFolder);
  const renamingId = useUiStore((s) => s.renamingId);
  const setRenaming = useUiStore((s) => s.setRenaming);
  const openCtxMenu = useUiStore((s) => s.openCtxMenu);
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);

  const [drag, setDrag] = useState<{ id: string; pos: "before" | "after" | "into" } | null>(null);

  // "Root Notes" is a user dir (created by the importer with a random id, not a
  // system entity) that holds parent-less notes. When it's a flat memo bucket
  // (no child folders), hoist its memos to the sidebar top level beneath the
  // folder tree instead of burying them one expand deep. See #49 item 5.
  const rootNotesDir = useMemo(
    () =>
      dirs.find(
        (d) => d.parent === SYSTEM_IDS.userspace && d.title.trim().toLowerCase() === "root notes",
      ),
    [dirs],
  );
  const hoistRootNotes = useMemo(
    () => Boolean(rootNotesDir) && !dirs.some((d) => d.parent === rootNotesDir?.id),
    [dirs, rootNotesDir],
  );
  const treeDirs = useMemo(
    () => (hoistRootNotes && rootNotesDir ? dirs.filter((d) => d.id !== rootNotesDir.id) : dirs),
    [dirs, hoistRootNotes, rootNotesDir],
  );
  const nodes = useMemo(() => flatten(treeDirs, openFolders), [treeDirs, openFolders]);

  const rootNotesMemos = useMemo(() => {
    if (!hoistRootNotes || !rootNotesDir) return [];
    return memos
      .filter((m) => m.parent === rootNotesDir.id)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [hoistRootNotes, rootNotesDir, memos]);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const childByParent = new Map<string, Dir[]>();
    for (const d of dirs) {
      if (d.parent) {
        const list = childByParent.get(d.parent) ?? [];
        list.push(d);
        childByParent.set(d.parent, list);
      }
    }
    function descend(id: string): number {
      const direct = memos.filter((m) => m.parent === id).length;
      const sub = (childByParent.get(id) ?? []).reduce((acc, c) => acc + descend(c.id), 0);
      const total = direct + sub;
      counts.set(id, total);
      return total;
    }
    for (const d of dirs) descend(d.id);
    return counts;
  }, [dirs, memos]);

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rels) {
      if (r.type === "tagged_as") counts.set(r.to, (counts.get(r.to) ?? 0) + 1);
    }
    return counts;
  }, [rels]);

  const starredCount = tagCounts.get(SYSTEM_IDS.tagStarred) ?? 0;

  const createDirAndRename = async (parent: string) => {
    try {
      const created = await api.dirs.create({ title: "New folder", parent });
      if (!openFolders.has(parent)) toggleFolder(parent);
      setRenaming(created.id);
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const handleDirContext = (e: React.MouseEvent, d: Dir) => {
    e.preventDefault();
    openCtxMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        {
          label: "New subfolder",
          onSelect: () => void createDirAndRename(d.id),
        },
        {
          label: "New note here",
          onSelect: () => api.memos.create({ title: "Untitled", parent: d.id }),
        },
        { separator: true },
        { label: "Rename", disabled: d.system, onSelect: () => setRenaming(d.id) },
        {
          label: "Delete folder",
          danger: true,
          disabled: d.system,
          onSelect: () =>
            ask({
              title: "Move folder to Trash?",
              body: `"${d.title}" and all its contents will be moved to the Trash.`,
              onConfirm: () => {
                try {
                  api.dirs.delete(d.id);
                  if (view.kind === "folder" && view.id === d.id) setView({ kind: "all" });
                } catch (err) {
                  toast((err as Error).message, "error");
                }
              },
            }),
        },
      ],
    });
  };

  const visibleTags = tags.filter((t) => !t.system);

  return (
    <aside className="pane sidebar">
      <div className="pane-body">
        <div className="tree">
          <TreeRow
            id="meta-all"
            label="All notes"
            Icon={Inbox}
            count={memos.length}
            isSelected={view.kind === "all"}
            onSelect={() => setView({ kind: "all" })}
          />
          <TreeRow
            id="meta-pinned"
            label="Pinned"
            Icon={Pin}
            count={memos.filter((m) => m.pinned).length}
            isSelected={view.kind === "pinned"}
            onSelect={() => setView({ kind: "pinned" })}
          />
          <TreeRow
            id="meta-starred"
            label="Starred"
            Icon={Star}
            count={starredCount}
            isSelected={view.kind === "starred"}
            onSelect={() => setView({ kind: "starred" })}
          />
          <TreeRow
            id="meta-allTags"
            label="All tags"
            Icon={TagIcon}
            count={visibleTags.length}
            isSelected={view.kind === "allTags"}
            onSelect={() => setView({ kind: "allTags" })}
          />
          <TreeRow
            id="meta-allAttach"
            label="All attachments"
            Icon={Folder}
            count={assets.length}
            isSelected={view.kind === "allAttach"}
            onSelect={() => setView({ kind: "allAttach" })}
          />
          <TreeRow
            id="meta-trash"
            label="Trash"
            Icon={Trash2}
            count={trashCount}
            isSelected={view.kind === "trash"}
            onSelect={() => setView({ kind: "trash" })}
          />

          <div className="tree-section">
            <span>Folders</span>
            <IconButton
              className="add"
              tooltip="New top-level folder"
              onClick={() => void createDirAndRename(SYSTEM_IDS.userspace)}
            >
              <Plus size={12} strokeWidth={1.6} />
            </IconButton>
          </div>
          {nodes.map(({ dir, depth, hasChildren }) => (
            <TreeRow
              key={dir.id}
              id={dir.id}
              label={dir.title}
              depth={depth}
              hasChildren={hasChildren}
              isOpen={openFolders.has(dir.id)}
              isSelected={view.kind === "folder" && view.id === dir.id}
              isRenaming={renamingId === dir.id}
              Icon={openFolders.has(dir.id) ? FolderOpen : Folder}
              count={folderCounts.get(dir.id) ?? 0}
              onToggle={() => toggleFolder(dir.id)}
              onSelect={() => setView({ kind: "folder", id: dir.id })}
              onContextMenu={(e) => handleDirContext(e, dir)}
              onRenameCommit={(next) => {
                if (next !== dir.title) {
                  try {
                    api.dirs.update(dir.id, { title: next });
                  } catch (err) {
                    toast((err as Error).message, "error");
                  }
                }
                setRenaming(null);
              }}
              onRenameCancel={() => setRenaming(null)}
              draggable={!dir.system}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("application/x-memolib-dir", dir.id);
              }}
              onDragOver={(e) => {
                if (
                  !e.dataTransfer.types.includes("application/x-memolib-dir") &&
                  !e.dataTransfer.types.includes("application/x-memolib-memo")
                )
                  return;
                e.preventDefault();
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const y = e.clientY - rect.top;
                const h = rect.height;
                const isMemoDrag = e.dataTransfer.types.includes("application/x-memolib-memo");
                let pos: "before" | "after" | "into";
                if (isMemoDrag) pos = "into";
                else if (y < 6) pos = "before";
                else if (y > h - 6) pos = "after";
                else pos = "into";
                setDrag({ id: dir.id, pos });
              }}
              onDragLeave={() => setDrag((d) => (d?.id === dir.id ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                const memoId = e.dataTransfer.getData("application/x-memolib-memo");
                if (memoId) {
                  try {
                    api.memos.move(memoId, dir.id);
                  } catch (err) {
                    toast((err as Error).message, "error");
                  }
                  setDrag(null);
                  return;
                }
                const dirId = e.dataTransfer.getData("application/x-memolib-dir");
                if (dirId && dirId !== dir.id) {
                  const pos = drag?.pos ?? "into";
                  try {
                    if (pos === "into") api.dirs.move(dirId, dir.id);
                    else api.dirs.move(dirId, dir.parent);
                  } catch (err) {
                    toast((err as Error).message, "error");
                  }
                }
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
              dropPos={drag?.id === dir.id ? drag.pos : null}
            />
          ))}

          {hoistRootNotes && rootNotesDir && rootNotesMemos.length > 0 && (
            <>
              <div className="tree-section">
                <span>Root notes</span>
              </div>
              {rootNotesMemos.map((m) => (
                <TreeRow
                  key={m.id}
                  id={m.id}
                  label={m.title || "Untitled"}
                  Icon={m.pinned ? Pin : FileText}
                  isSelected={
                    selectedMemoId === m.id && view.kind === "folder" && view.id === rootNotesDir.id
                  }
                  onSelect={() => navOpenMemoInView({ kind: "folder", id: rootNotesDir.id }, m.id)}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("application/x-memolib-memo", m.id);
                  }}
                />
              ))}
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
