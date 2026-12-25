import { Button, Checkbox, IconButton, Input, Segmented } from "@memolib6/ui";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { api, useAssets, useMemos, useRels } from "../../api/client";
import type { Asset } from "../../api/types";
import {
  type AssetCategory,
  CATEGORY_LABELS,
  classify,
  iconFor,
  isImage,
} from "../../lib/assetKinds";
import { formatBytes, relativeTime } from "../../lib/time";
import { useUiStore } from "../../store/ui";
import { AssetDetailPanel } from "./AssetDetailPanel";
import { AssetThumb } from "./AssetThumb";

type Filter = AssetCategory;

/** How many cards/rows to render before a "show more" step (#121). */
const PAGE_SIZE = 80;

export function AttachmentsView() {
  const assets = useAssets();
  const memos = useMemos();
  const rels = useRels();
  const selectMemo = useUiStore((s) => s.selectMemo);
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);

  const [filter, setFilter] = useState<Filter>("all");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState<"recent" | "name" | "size" | "type">("recent");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailId, setDetailId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const memoOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rels) {
      if (r.type === "attached") m.set(r.from, r.to);
    }
    return m;
  }, [rels]);

  const buckets = useMemo(() => {
    const out = { all: 0, images: 0, documents: 0, data: 0, other: 0 } as Record<Filter, number>;
    const sizes = { all: 0, images: 0, documents: 0, data: 0, other: 0 } as Record<Filter, number>;
    for (const a of assets) {
      const c = classify(a);
      out.all += 1;
      sizes.all += a.size;
      out[c] += 1;
      sizes[c] += a.size;
    }
    return { counts: out, sizes };
  }, [assets]);

  const visible = useMemo(() => {
    let pool = assets;
    if (filter !== "all") pool = pool.filter((a) => classify(a) === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      pool = pool.filter((a) => a.name.toLowerCase().includes(q));
    }
    return [...pool].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "size") return b.size - a.size;
      if (sort === "type") return a.ext.localeCompare(b.ext);
      return b.createdAt - a.createdAt;
    });
  }, [assets, filter, search, sort]);

  // Window the rendered set so a large library never fires hundreds of
  // thumbnail loads at once (#121). Reset the page whenever the result set
  // changes underneath us.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on query change, not on the derived array identity
  useEffect(() => setLimit(PAGE_SIZE), [filter, search, sort, layout]);
  const shown = visible.slice(0, limit);
  const hidden = visible.length - shown.length;

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkDelete = (e: MouseEvent<HTMLButtonElement>) =>
    ask({
      title: "Move attachments to Trash?",
      body: `${selected.size} attachment${selected.size === 1 ? "" : "s"} will be moved to the Trash.`,
      anchor: e.currentTarget,
      onConfirm: () => {
        for (const id of selected) {
          try {
            api.assets.delete(id);
          } catch (err) {
            toast((err as Error).message, "error");
          }
        }
        setSelected(new Set());
      },
    });

  const openSourceMemo = (assetId: string) => {
    const memoId = memoOf.get(assetId);
    if (!memoId) return;
    // Navigates to /memo/$id; the list (parent folder) is derived from the memo.
    selectMemo(memoId);
  };

  const detailIdx = detailId ? visible.findIndex((a) => a.id === detailId) : -1;
  const detailAsset = detailIdx >= 0 ? (visible[detailIdx] ?? null) : null;
  const goToIdx = (i: number) => {
    const a = visible[i];
    if (a) setDetailId(a.id);
  };

  const confirmDelete = (a: Asset, anchor: HTMLElement) =>
    ask({
      title: "Move attachment to Trash?",
      body: `"${a.name}" will be moved to the Trash.`,
      anchor,
      onConfirm: () => {
        api.assets.delete(a.id);
        setDetailId(null);
      },
    });

  return (
    <div className="attachments-view">
      <h1>All attachments</h1>
      <p className="lede">
        {buckets.counts.all} file{buckets.counts.all === 1 ? "" : "s"} ·{" "}
        {formatBytes(buckets.sizes.all)}
      </p>

      <div className="filter-cards">
        {(["all", "images", "documents", "data", "other"] as const).map((f) => (
          <button
            key={f}
            type="button"
            className={clsx("filter-card", { on: filter === f })}
            onClick={() => setFilter(f)}
          >
            <div className="filter-card-label">{CATEGORY_LABELS[f]}</div>
            <div className="filter-card-num">{buckets.counts[f]}</div>
            <div className="filter-card-size">{formatBytes(buckets.sizes[f])}</div>
          </button>
        ))}
      </div>

      <div className="view-controls">
        <Input
          className="view-search"
          placeholder="Filter by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Segmented
          ariaLabel="Sort attachments by"
          value={sort}
          onChange={setSort}
          options={[
            { value: "recent", label: "recent" },
            { value: "name", label: "name" },
            { value: "size", label: "size" },
            { value: "type", label: "type" },
          ]}
        />
        <Segmented
          ariaLabel="Attachment layout"
          value={layout}
          onChange={setLayout}
          options={[
            { value: "grid", label: "grid" },
            { value: "list", label: "list" },
          ]}
        />
      </div>

      {selected.size > 0 && (
        <div className="bulk-bar">
          {selected.size} selected ·{" "}
          {formatBytes(
            visible.filter((a) => selected.has(a.id)).reduce((acc, a) => acc + a.size, 0),
          )}
          <Button variant="danger" onClick={bulkDelete}>
            <Trash2 size={12} /> Delete
          </Button>
          <Button onClick={() => setSelected(new Set())}>Cancel</Button>
        </div>
      )}

      {layout === "grid" ? (
        <div className="attach-grid">
          {shown.map((a) => {
            const orphan = !memoOf.has(a.id);
            const isImg = isImage(a);
            return (
              <div
                key={a.id}
                className={clsx("attach-card", { selected: selected.has(a.id), orphan })}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) toggleSel(a.id);
                  else setDetailId(a.id);
                }}
              >
                <div className={clsx("attach-thumb", { "has-img": isImg })}>
                  <AssetThumb asset={a} size={240} iconSize={32} />
                  <span className="ext-badge">{a.ext}</span>
                </div>
                <div className="attach-name" title={a.name}>
                  {a.name}
                </div>
                <div className="attach-meta">
                  {formatBytes(a.size)} · {relativeTime(a.createdAt)}
                </div>
              </div>
            );
          })}
          {hidden > 0 && (
            <button
              type="button"
              className="attach-show-more"
              onClick={() => setLimit((n) => n + PAGE_SIZE)}
            >
              Show {Math.min(PAGE_SIZE, hidden)} more
              <span className="muted"> ({hidden} hidden)</span>
            </button>
          )}
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 32 }} />
              <th>Name</th>
              <th>Type</th>
              <th>Size</th>
              <th>Note</th>
              <th>Added</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((a) => {
              const memoId = memoOf.get(a.id);
              const m = memos.find((mm) => mm.id === memoId);
              const Icon = iconFor(a);
              return (
                <tr key={a.id} className={clsx({ selected: selected.has(a.id) })}>
                  <td>
                    <Checkbox checked={selected.has(a.id)} onChange={() => toggleSel(a.id)} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ display: "inline-flex", gap: 6, alignItems: "center" }}
                      onClick={() => setDetailId(a.id)}
                    >
                      <Icon size={14} strokeWidth={1.5} />
                      {a.name}
                    </button>
                  </td>
                  <td>
                    <span className="ext-pill">{a.ext}</span>
                  </td>
                  <td className="num">{formatBytes(a.size)}</td>
                  <td>
                    {m ? (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => openSourceMemo(a.id)}
                      >
                        {m.title || "Untitled"}
                      </button>
                    ) : (
                      <span className="muted">orphaned</span>
                    )}
                  </td>
                  <td className="num muted">{relativeTime(a.createdAt)}</td>
                  <td>
                    <IconButton
                      tone="danger"
                      onClick={(e) =>
                        ask({
                          title: "Move attachment to Trash?",
                          body: `"${a.name}" will be moved to the Trash.`,
                          anchor: e.currentTarget,
                          onConfirm: () => api.assets.delete(a.id),
                        })
                      }
                    >
                      <Trash2 size={12} />
                    </IconButton>
                  </td>
                </tr>
              );
            })}
            {hidden > 0 && (
              <tr>
                <td colSpan={7}>
                  <button
                    type="button"
                    className="attach-show-more"
                    onClick={() => setLimit((n) => n + PAGE_SIZE)}
                  >
                    Show {Math.min(PAGE_SIZE, hidden)} more
                    <span className="muted"> ({hidden} hidden)</span>
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      <AssetDetailPanel
        asset={detailAsset}
        memoId={detailAsset ? (memoOf.get(detailAsset.id) ?? null) : null}
        onClose={() => setDetailId(null)}
        onOpenMemo={(memoId) => {
          setDetailId(null);
          selectMemo(memoId);
        }}
        onDelete={confirmDelete}
        onRename={(a, name) =>
          api.assets.patch(a.id, { name }).catch((err) => toast((err as Error).message, "error"))
        }
        hasPrev={detailIdx > 0}
        hasNext={detailIdx >= 0 && detailIdx < visible.length - 1}
        onPrev={() => goToIdx(detailIdx - 1)}
        onNext={() => goToIdx(detailIdx + 1)}
      />
    </div>
  );
}
