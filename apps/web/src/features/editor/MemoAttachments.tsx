import { IconButton } from "@memolib6/ui";
import clsx from "clsx";
import { ChevronDown, ChevronRight, ExternalLink, Plus, X } from "lucide-react";
import type { MouseEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { openAsset } from "../../api/storage";
import type { Asset } from "../../api/types";
import { isImage } from "../../lib/assetKinds";
import { formatBytes } from "../../lib/time";
import { useAssetUrl } from "../../lib/useAssetUrl";
import { useUiStore } from "../../store/ui";
import { AssetDetailPanel } from "../attachments-view/AssetDetailPanel";
import { AssetThumb } from "../attachments-view/AssetThumb";

const TEASER_COUNT = 4;
/** How many cards to render before a "show more" step (#121 — cap concurrent thumbnail loads). */
const GRID_PAGE = 60;

/** Teaser thumbnail: tiny image that falls back to the extension label on error. */
function TeaserMini({ asset, onOpen }: { asset: Asset; onOpen: () => void }) {
  const image = isImage(asset);
  const { url, failed } = useAssetUrl(image ? asset.id : null, 80);
  const broken = !image || failed;
  return (
    <button type="button" className="memo-attach-mini" title={asset.name} onClick={onOpen}>
      {broken ? (
        <span className="memo-attach-mini-ext">{asset.ext}</span>
      ) : (
        url && <img src={url} alt="" decoding="async" />
      )}
    </button>
  );
}

interface Props {
  memoId: string;
  assets: Asset[];
  /** Open the OS file picker to attach more (the toolbar paperclip path). */
  onPick: () => void;
}

/**
 * Memo-editor attachments pane (#110). Replaces the old wall of opaque text
 * chips with a collapsible thumbnail grid that reuses the All-attachments visual
 * language (`.attach-card`, `AssetThumb`, `classify`) and opens the same non-modal
 * `AssetDetailPanel` for preview + metadata + rename. Collapsed by default so the
 * writing surface stays dominant; teaser thumbnails hint at what's attached.
 */
export function MemoAttachments({ memoId, assets, onPick }: Props) {
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);
  const selectMemo = useUiStore((s) => s.selectMemo);

  const [expanded, setExpanded] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [limit, setLimit] = useState(GRID_PAGE);

  // Reset the windowed page when switching memos so a long list doesn't carry
  // its expanded count over to a memo with fewer attachments.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset keyed on the memo, not the effect body
  useEffect(() => setLimit(GRID_PAGE), [memoId]);

  const detailIdx = useMemo(
    () => (detailId ? assets.findIndex((a) => a.id === detailId) : -1),
    [detailId, assets],
  );
  const detailAsset = detailIdx >= 0 ? (assets[detailIdx] ?? null) : null;
  const goToIdx = (i: number) => {
    const a = assets[i];
    if (a) setDetailId(a.id);
  };

  // Detach = move the asset to Trash (memolib's model: an attached asset is
  // owned by its memo). Confirm first, since the × used to delete silently.
  const confirmDetach = (a: Asset, anchor: HTMLElement) =>
    ask({
      title: "Detach attachment?",
      body: `"${a.name}" will be detached and moved to the Trash.`,
      confirmLabel: "Detach",
      anchor,
      onConfirm: () => {
        void (async () => {
          try {
            await api.rels.remove("attached", a.id, memoId);
            await api.assets.delete(a.id);
            setDetailId((cur) => (cur === a.id ? null : cur));
          } catch (err) {
            toast((err as Error).message, "error");
          }
        })();
      },
    });

  const rename = (a: Asset, name: string) =>
    api.assets.patch(a.id, { name }).catch((err) => toast((err as Error).message, "error"));

  const teaser = assets.slice(0, TEASER_COUNT);
  const extra = assets.length - teaser.length;

  return (
    <div className="memo-attachments">
      <div className="memo-attach-head">
        <button
          type="button"
          className="memo-attach-toggle"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          {expanded ? (
            <ChevronDown size={13} strokeWidth={1.8} />
          ) : (
            <ChevronRight size={13} strokeWidth={1.8} />
          )}
          <span className="label">Attachments</span>
          <span className="memo-attach-count">{assets.length}</span>
        </button>

        {!expanded && (
          <div className="memo-attach-teaser" aria-hidden>
            {teaser.map((a) => (
              <TeaserMini
                key={a.id}
                asset={a}
                onOpen={() => {
                  setExpanded(true);
                  setDetailId(a.id);
                }}
              />
            ))}
            {extra > 0 && <span className="memo-attach-more">+{extra}</span>}
          </div>
        )}

        <span className="grow" />
        <IconButton tooltip="Attach file" onClick={onPick}>
          <Plus size={14} strokeWidth={1.8} />
        </IconButton>
      </div>

      {expanded && (
        <div className="memo-attach-grid">
          {assets.slice(0, limit).map((a) => {
            const img = isImage(a);
            return (
              <div
                key={a.id}
                className={clsx("attach-card", { "memo-attach-active": a.id === detailId })}
                onClick={() => setDetailId(a.id)}
              >
                <div className={clsx("attach-thumb", { "has-img": img })}>
                  <AssetThumb asset={a} size={160} iconSize={28} />
                  <span className="ext-badge">{a.ext}</span>
                  <div className="attach-card-actions">
                    <button
                      type="button"
                      className="attach-card-act"
                      title="Open in new tab"
                      onClick={(e: MouseEvent) => {
                        e.stopPropagation();
                        openAsset(a.id).catch((err) => toast((err as Error).message, "error"));
                      }}
                    >
                      <ExternalLink size={12} strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      className="attach-card-act danger"
                      title="Detach"
                      onClick={(e: MouseEvent<HTMLButtonElement>) => {
                        e.stopPropagation();
                        confirmDetach(a, e.currentTarget);
                      }}
                    >
                      <X size={12} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>
                <div className="attach-name" title={a.name}>
                  {a.name}
                </div>
                <div className="attach-meta">
                  {a.ext.toUpperCase()} · {formatBytes(a.size)}
                </div>
              </div>
            );
          })}
          {assets.length > limit && (
            <button
              type="button"
              className="attach-show-more"
              onClick={() => setLimit((n) => n + GRID_PAGE)}
            >
              Show {Math.min(GRID_PAGE, assets.length - limit)} more
              <span className="muted"> ({assets.length - limit} hidden)</span>
            </button>
          )}
        </div>
      )}

      <AssetDetailPanel
        asset={detailAsset}
        memoId={memoId}
        onClose={() => setDetailId(null)}
        onOpenMemo={(id) => {
          setDetailId(null);
          selectMemo(id);
        }}
        onDelete={confirmDetach}
        onRename={rename}
        hasPrev={detailIdx > 0}
        hasNext={detailIdx >= 0 && detailIdx < assets.length - 1}
        onPrev={() => goToIdx(detailIdx - 1)}
        onNext={() => goToIdx(detailIdx + 1)}
      />
    </div>
  );
}
