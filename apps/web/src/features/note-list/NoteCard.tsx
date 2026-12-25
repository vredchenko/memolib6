import { Chip, Tooltip } from "@memolib6/ui";
import clsx from "clsx";
import { Folder, Paperclip, Pin, Star } from "lucide-react";
import type { Memo, Tag } from "../../api/types";
import { relativeTime } from "../../lib/time";
import { snippetParts } from "./snippet";

interface ParentRef {
  label: string;
  path: string;
  onOpen: () => void;
}

interface Props {
  memo: Memo;
  /** User tags only — system tags (starred/pinned) are filtered out by the caller. */
  tags: Tag[];
  starred: boolean;
  attachmentCount: number;
  /** Excerpt of the body around a search match, as search_memos() returns it. */
  snippet?: string | undefined;
  /** When set (e.g. in the tag view), shows a clickable parent-dir chip. */
  parent?: ParentRef;
  selected: boolean;
  onSelect: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onDragStart?: (e: React.DragEvent) => void;
}

export function NoteCard({
  memo,
  tags,
  starred,
  attachmentCount,
  snippet,
  parent,
  selected,
  onSelect,
  onContextMenu,
  onDragStart,
}: Props) {
  // Memo bodies aren't loaded in the list (/hydrate strips them), so we show
  // metadata rather than a body preview. Placeholder copy until designed (#63).
  const metaBits = [
    `created ${relativeTime(memo.createdAt)}`,
    `${tags.length} ${tags.length === 1 ? "tag" : "tags"}`,
    ...(attachmentCount > 0
      ? [`${attachmentCount} ${attachmentCount === 1 ? "attachment" : "attachments"}`]
      : []),
  ];
  return (
    <div
      className={clsx("note-card", { selected })}
      onClick={onSelect}
      onContextMenu={onContextMenu}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/x-memolib-memo", memo.id);
        onDragStart?.(e);
      }}
    >
      <div className="note-card-title">
        {memo.pinned && <Pin size={11} className="pin" />}
        {starred && <Star size={11} className="star" />}
        {memo.title || "Untitled"}
      </div>
      <div className="note-card-meta">
        <span>{relativeTime(memo.updatedAt)}</span>
        {attachmentCount > 0 && (
          <Tooltip label={`${attachmentCount} attachment${attachmentCount === 1 ? "" : "s"}`}>
            <span className="note-card-attach">
              <Paperclip size={11} strokeWidth={1.6} />
              {attachmentCount}
            </span>
          </Tooltip>
        )}
        {parent && (
          <Tooltip label={parent.path}>
            <button
              type="button"
              className="note-card-parent"
              onClick={(e) => {
                e.stopPropagation();
                parent.onOpen();
              }}
            >
              <Folder size={11} strokeWidth={1.6} />
              {parent.label}
            </button>
          </Tooltip>
        )}
      </div>
      {snippet && (
        <div className="note-card-hit">
          {snippetParts(snippet).map((part, i) =>
            part.hit ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>,
          )}
        </div>
      )}
      <div className="note-card-snippet">
        <div className="note-card-todo">TODO</div>
        <div className="note-card-metaline">{metaBits.join(" · ")}</div>
      </div>
      {tags.length > 0 && (
        <div className="note-card-tags">
          {tags.map((t) => (
            <Chip key={t.id} color={t.color} {...(t.description ? { title: t.description } : {})}>
              {t.name}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
