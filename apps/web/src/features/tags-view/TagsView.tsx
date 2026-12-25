import { Button, Checkbox, Chip, IconButton, Input, Segmented, Tooltip } from "@memolib6/ui";
import clsx from "clsx";
import { Hash, Plus, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { useMemo, useState } from "react";
import { api, useMemos, useRels, useTags } from "../../api/client";
import { hueBarGradient, tagColorFromHue, tagColorVars } from "../../lib/tag-color";
import { useUiStore } from "../../store/ui";

const HUE_BAR = hueBarGradient();

export function TagsView() {
  const tags = useTags();
  const memos = useMemos();
  const rels = useRels();
  const setView = useUiStore((s) => s.setView);
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);
  const openTagModal = useUiStore((s) => s.openTagModal);

  const [layout, setLayout] = useState<"cloud" | "list">("cloud");
  const [sort, setSort] = useState<"usage" | "name" | "recent">("usage");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);

  const usage = useMemo(() => {
    const m = new Map<string, { count: number; lastUsed: number }>();
    for (const r of rels) {
      if (r.type !== "tagged_as") continue;
      const memo = memos.find((mm) => mm.id === r.from);
      if (!memo) continue;
      const cur = m.get(r.to) ?? { count: 0, lastUsed: 0 };
      cur.count += 1;
      if (memo.updatedAt > cur.lastUsed) cur.lastUsed = memo.updatedAt;
      m.set(r.to, cur);
    }
    return m;
  }, [rels, memos]);

  const visible = useMemo(() => {
    let pool = tags.filter((t) => !t.system);
    if (filter.trim()) {
      const q = filter.toLowerCase();
      pool = pool.filter((t) => t.name.toLowerCase().includes(q));
    }
    return [...pool].sort((a, b) => {
      const ua = usage.get(a.id);
      const ub = usage.get(b.id);
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "recent") return (ub?.lastUsed ?? 0) - (ua?.lastUsed ?? 0);
      return (ub?.count ?? 0) - (ua?.count ?? 0) || a.name.localeCompare(b.name);
    });
  }, [tags, filter, sort, usage]);

  const maxCount = Math.max(1, ...visible.map((t) => usage.get(t.id)?.count ?? 0));
  const unusedCount = visible.filter((t) => (usage.get(t.id)?.count ?? 0) === 0).length;

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkDelete = (e: MouseEvent<HTMLButtonElement>) =>
    ask({
      title: "Move tags to Trash?",
      body: `${selected.size} tag${selected.size === 1 ? "" : "s"} will be moved to the Trash and removed from every note.`,
      anchor: e.currentTarget,
      onConfirm: () => {
        for (const id of selected) {
          try {
            api.tags.delete(id);
          } catch (err) {
            toast((err as Error).message, "error");
          }
        }
        setSelected(new Set());
      },
    });

  return (
    <div className="tags-view">
      <h1>All tags</h1>
      <p className="lede">
        {visible.length} tag{visible.length === 1 ? "" : "s"}
        {unusedCount > 0 && (
          <>
            {" · "}
            <button
              type="button"
              className="cta"
              onClick={(e) =>
                ask({
                  title: "Clean up unused tags?",
                  body: `${unusedCount} unused tag${unusedCount === 1 ? "" : "s"} will be removed.`,
                  danger: true,
                  anchor: e.currentTarget,
                  onConfirm: () => {
                    for (const t of visible) {
                      if ((usage.get(t.id)?.count ?? 0) === 0) {
                        try {
                          api.tags.delete(t.id);
                        } catch (err) {
                          toast((err as Error).message, "error");
                        }
                      }
                    }
                  },
                })
              }
            >
              Clean up unused
            </button>
          </>
        )}
      </p>

      <div className="view-controls">
        <Input
          className="view-search"
          placeholder="Filter tags…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <Segmented
          ariaLabel="Sort tags by"
          value={sort}
          onChange={setSort}
          options={[
            { value: "usage", label: "usage" },
            { value: "name", label: "name" },
            { value: "recent", label: "recent" },
          ]}
        />
        <Segmented
          ariaLabel="Tag layout"
          value={layout}
          onChange={setLayout}
          options={[
            { value: "cloud", label: "cloud" },
            { value: "list", label: "list" },
          ]}
        />
        <Button variant="primary" onClick={() => openTagModal({ mode: "create" })}>
          <Plus size={12} /> New tag
        </Button>
      </div>

      {selected.size > 0 && (
        <div className="bulk-bar">
          {selected.size} selected
          <Button variant="danger" onClick={bulkDelete}>
            <Trash2 size={12} /> Delete
          </Button>
          <Button onClick={() => setSelected(new Set())}>Cancel</Button>
        </div>
      )}

      {layout === "cloud" ? (
        <div className="tag-cloud">
          {visible.map((t) => {
            const u = usage.get(t.id);
            return (
              <Tooltip key={t.id} label={t.description || undefined}>
                <button
                  type="button"
                  className={clsx("tag-big", { selected: selected.has(t.id) })}
                  style={tagColorVars(t.color)}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey) toggleSel(t.id);
                    else setView({ kind: "tag", id: t.id });
                  }}
                >
                  <Hash size={12} /> {t.name}
                  <span className="count">{u?.count ?? 0}</span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 32 }} />
              <th>Tag</th>
              <th>Color</th>
              <th>Uses</th>
              <th>Distribution</th>
              <th>Last used</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => {
              const u = usage.get(t.id);
              const pct = maxCount ? ((u?.count ?? 0) / maxCount) * 100 : 0;
              return (
                <tr key={t.id} className={clsx({ selected: selected.has(t.id) })}>
                  <td>
                    <Checkbox checked={selected.has(t.id)} onChange={() => toggleSel(t.id)} />
                  </td>
                  <td>
                    {editingId === t.id ? (
                      <Input
                        ref={(el) => el?.focus()}
                        defaultValue={t.name}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            api.tags.update(t.id, {
                              name: (e.target as HTMLInputElement).value.trim(),
                            });
                            setEditingId(null);
                          } else if (e.key === "Escape") setEditingId(null);
                        }}
                        onBlur={(e) => {
                          api.tags.update(t.id, { name: e.target.value.trim() });
                          setEditingId(null);
                        }}
                      />
                    ) : (
                      <Chip color={t.color} onDoubleClick={() => setEditingId(t.id)}>
                        {t.name}
                      </Chip>
                    )}
                  </td>
                  <td>
                    <div className="hue-cell">
                      <span className="swatch" style={tagColorVars(t.color)} aria-hidden />
                      <input
                        type="range"
                        className="hue-slider"
                        min={0}
                        max={359}
                        step={1}
                        value={Math.round(t.color.h)}
                        style={{ background: HUE_BAR }}
                        onChange={(e) =>
                          api.tags.update(t.id, {
                            color: tagColorFromHue(Number(e.target.value)),
                          })
                        }
                        aria-label={`Hue for ${t.name}`}
                      />
                    </div>
                  </td>
                  <td className="num">{u?.count ?? 0}</td>
                  <td>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="num muted">
                    {u?.lastUsed ? new Date(u.lastUsed).toLocaleDateString() : "—"}
                  </td>
                  <td>
                    <IconButton onClick={() => openTagModal({ mode: "edit", tagId: t.id })}>
                      Edit…
                    </IconButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
