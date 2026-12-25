import { Button, IconButton, Input, Panel } from "@memolib6/ui";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import type { MouseEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useDirs, useMemos } from "../../api/client";
import { openAsset } from "../../api/storage";
import type { Asset } from "../../api/types";
import { isImage } from "../../lib/assetKinds";
import { dirPath } from "../../lib/assetUrls";
import { formatBytes, relativeTime } from "../../lib/time";
import { useAssetUrl, useSignedAssetUrl } from "../../lib/useAssetUrl";
import { ZoomableImage } from "./ZoomableImage";

interface Props {
  asset: Asset | null;
  /** Memo this asset is attached to, if any. */
  memoId: string | null;
  onClose: () => void;
  onOpenMemo: (memoId: string) => void;
  onDelete: (asset: Asset, anchor: HTMLElement) => void;
  /** When provided, the title becomes inline-editable (rename, #110). */
  onRename?: (asset: Asset, name: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
}

/** Inline-editable asset name shown in the panel header (#110). */
function RenameTitle({
  asset,
  onRename,
}: {
  asset: Asset;
  onRename: (a: Asset, name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(asset.name);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus + select the field the moment rename starts (avoids the autoFocus lint
  // rule, and selecting makes a quick full replace easy).
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const start = () => {
    setDraft(asset.name);
    setEditing(true);
  };
  const commit = () => {
    const next = draft.trim();
    if (next && next !== asset.name) onRename(asset, next);
    setEditing(false);
  };
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") commit();
    else if (e.key === "Escape") {
      e.stopPropagation();
      setEditing(false);
    }
  };

  if (!editing) {
    return (
      <span className="asset-rename-title">
        <span className="asset-rename-name" title={asset.name}>
          {asset.name}
        </span>
        <IconButton tooltip="Rename" onClick={start}>
          <Pencil size={13} strokeWidth={1.6} />
        </IconButton>
      </span>
    );
  }
  return (
    <span className="asset-rename-title editing">
      <Input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
      />
      <IconButton tooltip="Save" onClick={commit}>
        <Check size={14} strokeWidth={1.8} />
      </IconButton>
      <IconButton tooltip="Cancel" onClick={() => setEditing(false)}>
        <X size={14} strokeWidth={1.8} />
      </IconButton>
    </span>
  );
}

/**
 * Asset detail / preview in a non-modal side `Panel` (#92, was a Modal in #78).
 * Inline preview (bespoke pan/zoom image lightbox, PDF embed, or graceful
 * fallback), at-a-glance metadata, the memo + folder breadcrumb it's attached
 * to, and actions — without leaving the grid, which stays interactive so you can
 * click another thumbnail to swap the panel. ←/→ step through the visible list
 * (handled by AttachmentsView); Esc closes (handled by Panel).
 */
export function AssetDetailPanel({
  asset,
  memoId,
  onClose,
  onOpenMemo,
  onDelete,
  onRename,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: Props) {
  const memos = useMemos();
  const dirs = useDirs();
  // Image dimensions are read client-side from the loaded <img>; no backend
  // change needed. Keyed by asset id so a stale reading never bleeds across.
  const [dims, setDims] = useState<{ id: string; w: number; h: number } | null>(null);

  // ←/→ step through the visible list (Esc is handled by Panel). Runs only while
  // a detail is open; guarded so it's inert when the panel is closed.
  const open = asset !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && hasPrev) onPrev?.();
      else if (e.key === "ArrowRight" && hasNext) onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hasPrev, hasNext, onPrev, onNext]);

  // Images are fetched with the session token; the PDF viewer has to load the
  // file itself, so it gets a short-lived signed link instead.
  const isImg = asset ? isImage(asset) : false;
  const isPdf = asset?.ext === "pdf";
  const image = useAssetUrl(isImg ? asset?.id : null);
  const pdf = useSignedAssetUrl(isPdf ? asset?.id : null);

  if (!asset) return null;

  const memo = memoId ? memos.find((m) => m.id === memoId) : null;
  const crumbs = memo ? dirPath(dirs, memo.parent) : [];
  const shownDims = dims && dims.id === asset.id ? dims : null;

  return (
    <Panel
      open
      onClose={onClose}
      width={460}
      className="asset-detail-panel"
      title={onRename ? <RenameTitle asset={asset} onRename={onRename} /> : asset.name}
      headerActions={
        <>
          <IconButton tooltip="Previous (←)" disabled={!hasPrev} onClick={() => onPrev?.()}>
            <ChevronLeft size={16} />
          </IconButton>
          <IconButton tooltip="Next (→)" disabled={!hasNext} onClick={() => onNext?.()}>
            <ChevronRight size={16} />
          </IconButton>
        </>
      }
      footer={
        <>
          <Button onClick={() => void openAsset(asset.id)}>
            <ExternalLink size={13} /> Open in new tab
          </Button>
          {memo && <Button onClick={() => onOpenMemo(memo.id)}>Go to memo</Button>}
          <span style={{ flex: 1 }} />
          <Button
            variant="danger"
            onClick={(e: MouseEvent<HTMLButtonElement>) => onDelete(asset, e.currentTarget)}
          >
            <Trash2 size={13} /> Delete
          </Button>
        </>
      }
    >
      <div className="asset-detail">
        <div className="asset-preview">
          {isImg && image.url ? (
            <ZoomableImage
              key={asset.id}
              src={image.url}
              alt={asset.name}
              onNaturalSize={(w, h) => setDims({ id: asset.id, w, h })}
            />
          ) : isPdf && pdf.url ? (
            <iframe title={asset.name} src={pdf.url} className="asset-preview-pdf" />
          ) : (isImg && !image.failed) || (isPdf && !pdf.failed) ? (
            <span className="thumb-skeleton" aria-hidden />
          ) : (
            <div className="asset-preview-fallback">
              <FileText size={48} strokeWidth={1} />
              <span>No inline preview for .{asset.ext}</span>
            </div>
          )}
        </div>

        <dl className="asset-facts">
          <dt>Type</dt>
          <dd>{asset.mime ?? asset.ext.toUpperCase()}</dd>
          <dt>Size</dt>
          <dd>{formatBytes(asset.size)}</dd>
          {shownDims && (
            <>
              <dt>Dimensions</dt>
              <dd>
                {shownDims.w} × {shownDims.h} px
              </dd>
            </>
          )}
          <dt>Added</dt>
          <dd>{relativeTime(asset.createdAt)}</dd>
          <dt>Attached to</dt>
          <dd>
            {memo ? (
              <span className="asset-attached">
                {crumbs.length > 0 && <span className="asset-crumbs">{crumbs.join(" / ")}</span>}
                <button type="button" className="link-btn" onClick={() => onOpenMemo(memo.id)}>
                  {memo.title || "Untitled"}
                </button>
              </span>
            ) : (
              <span className="muted">orphaned</span>
            )}
          </dd>
        </dl>
      </div>
    </Panel>
  );
}
