import clsx from "clsx";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";

interface Props {
  id: string;
  label: string;
  count?: number;
  depth?: number;
  hasChildren?: boolean;
  isOpen?: boolean;
  isSelected?: boolean;
  isRenaming?: boolean;
  Icon?: LucideIcon;
  iconClass?: string;
  onToggle?: () => void;
  onSelect?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onRenameCommit?: (next: string) => void;
  onRenameCancel?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  dropPos?: "before" | "after" | "into" | null;
  dragging?: boolean;
}

export function TreeRow({
  label,
  count,
  depth = 0,
  hasChildren,
  isOpen,
  isSelected,
  isRenaming,
  Icon,
  iconClass,
  onToggle,
  onSelect,
  onContextMenu,
  onRenameCommit,
  onRenameCancel,
  draggable,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  dropPos,
  dragging,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isRenaming]);

  return (
    <div
      className={clsx("tree-row", {
        selected: isSelected,
        dragging,
        "drop-before": dropPos === "before",
        "drop-after": dropPos === "after",
        "drop-into": dropPos === "into",
      })}
      style={{ paddingLeft: 4 + depth * 14 }}
      onClick={onSelect}
      onContextMenu={onContextMenu}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      <span
        className={clsx("tree-chevron", { open: isOpen })}
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.();
        }}
        style={{ visibility: hasChildren ? "visible" : "hidden" }}
      >
        <ChevronRight size={12} strokeWidth={2} />
      </span>
      <span className={clsx("tree-icon", iconClass)}>
        {Icon ? <Icon size={14} strokeWidth={1.6} /> : null}
      </span>
      {isRenaming ? (
        <input
          ref={inputRef}
          className="rename-input"
          defaultValue={label}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onRenameCommit?.((e.target as HTMLInputElement).value.trim() || label);
            } else if (e.key === "Escape") {
              onRenameCancel?.();
            }
          }}
          onBlur={(e) => onRenameCommit?.((e.target as HTMLInputElement).value.trim() || label)}
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span className="tree-label">{label}</span>
      )}
      {!isRenaming && typeof count === "number" && count > 0 && (
        <span className="tree-count">{count}</span>
      )}
    </div>
  );
}
