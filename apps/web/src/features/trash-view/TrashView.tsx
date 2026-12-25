import { Button, IconButton } from "@memolib6/ui";
import { FileText, Folder, Hash, Paperclip, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { useMemo } from "react";
import {
  api,
  useTrashedAssets,
  useTrashedDirs,
  useTrashedMemos,
  useTrashedTags,
} from "../../api/client";
import { relativeTime } from "../../lib/time";
import { useUiStore } from "../../store/ui";

type TrashKind = "dir" | "memo" | "tag" | "asset";
interface TrashItem {
  kind: TrashKind;
  id: string;
  label: string;
  deletedAt: number;
}

const KIND_ICON = {
  dir: Folder,
  memo: FileText,
  tag: Hash,
  asset: Paperclip,
} as const;
const KIND_LABEL = { dir: "Folder", memo: "Note", tag: "Tag", asset: "Attachment" } as const;

function purge(kind: TrashKind, id: string): Promise<void> {
  if (kind === "dir") return api.dirs.deletePermanent(id);
  if (kind === "memo") return api.memos.deletePermanent(id);
  if (kind === "tag") return api.tags.deletePermanent(id);
  return api.assets.deletePermanent(id);
}

export function TrashView() {
  const dirs = useTrashedDirs();
  const memos = useTrashedMemos();
  const tags = useTrashedTags();
  const assets = useTrashedAssets();
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);

  const items = useMemo<TrashItem[]>(() => {
    const out: TrashItem[] = [
      ...dirs.map((d) => ({
        kind: "dir" as const,
        id: d.id,
        label: d.title || "Untitled folder",
        deletedAt: d.deletedAt ?? 0,
      })),
      ...memos.map((m) => ({
        kind: "memo" as const,
        id: m.id,
        label: m.title || "Untitled",
        deletedAt: m.deletedAt ?? 0,
      })),
      ...tags.map((t) => ({
        kind: "tag" as const,
        id: t.id,
        label: t.name,
        deletedAt: t.deletedAt ?? 0,
      })),
      ...assets.map((a) => ({
        kind: "asset" as const,
        id: a.id,
        label: a.name,
        deletedAt: a.deletedAt ?? 0,
      })),
    ];
    return out.sort((a, b) => b.deletedAt - a.deletedAt);
  }, [dirs, memos, tags, assets]);

  const deleteForever = (item: TrashItem, e: MouseEvent<HTMLButtonElement>) =>
    ask({
      title: "Delete forever?",
      body: `"${item.label}" will be permanently deleted. This cannot be undone.`,
      danger: true,
      confirmLabel: "Delete forever",
      anchor: e.currentTarget,
      onConfirm: () => {
        purge(item.kind, item.id).catch((err) => toast((err as Error).message, "error"));
      },
    });

  const emptyTrash = (e: MouseEvent<HTMLButtonElement>) =>
    ask({
      title: "Empty Trash?",
      body: `All ${items.length} item${items.length === 1 ? "" : "s"} in the Trash will be permanently deleted. This cannot be undone.`,
      danger: true,
      confirmLabel: "Empty Trash",
      anchor: e.currentTarget,
      onConfirm: () => {
        api.trash.empty().catch((err) => toast((err as Error).message, "error"));
      },
    });

  return (
    <div className="trash-view">
      <div className="trash-head">
        <div>
          <h1>Trash</h1>
          <p className="lede">
            {items.length} item{items.length === 1 ? "" : "s"} · deleting is permanent — there is no
            restore.
          </p>
        </div>
        {items.length > 0 && (
          <Button variant="danger" onClick={emptyTrash}>
            <Trash2 size={14} strokeWidth={1.6} /> Empty Trash
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="trash-empty">The Trash is empty.</div>
      ) : (
        <ul className="trash-list">
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind];
            return (
              <li key={`${item.kind}:${item.id}`} className="trash-row">
                <Icon size={15} strokeWidth={1.6} className="trash-row-icon" />
                <span className="trash-row-label">{item.label}</span>
                <span className="trash-row-kind">{KIND_LABEL[item.kind]}</span>
                <span className="trash-row-when">{relativeTime(item.deletedAt)}</span>
                <IconButton
                  tone="danger"
                  tooltip="Delete forever"
                  onClick={(e) => deleteForever(item, e)}
                >
                  <Trash2 size={14} strokeWidth={1.6} />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
