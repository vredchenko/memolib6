import { Kbd, TitlebarButton, Tooltip } from "@memolib6/ui";
import { ChevronRight, Library, Plus, Search, Settings as SettingsIcon } from "lucide-react";
import { useMemo } from "react";
import { SYSTEM_IDS } from "@/shared";
import { api, useDirs, useTags } from "../../api/client";
import type { Dir } from "../../api/types";
import { useView } from "../../app/nav";
import { useUiStore } from "../../store/ui";

interface Crumb {
  label: string;
  onClick?: () => void;
}

export function Titlebar() {
  const view = useView();
  const setView = useUiStore((s) => s.setView);
  const selectMemo = useUiStore((s) => s.selectMemo);
  const openSettings = useUiStore((s) => s.openSettings);
  const search = useUiStore((s) => s.search);
  const setSearch = useUiStore((s) => s.setSearch);
  const dirs = useDirs();
  const tags = useTags();

  const onNewMemo = async () => {
    const parent = view.kind === "folder" && view.id ? view.id : SYSTEM_IDS.userspace;
    const m = await api.memos.create({ title: "Untitled", parent });
    selectMemo(m.id);
  };

  const crumbs = useMemo<Crumb[]>(() => {
    const home: Crumb = { label: "memolib6", onClick: () => setView({ kind: "all" }) };
    switch (view.kind) {
      case "all":
        return [{ label: "memolib6" }, { label: "All notes" }];
      case "pinned":
        return [home, { label: "Pinned" }];
      case "starred":
        return [home, { label: "Starred" }];
      case "allTags":
        return [home, { label: "All tags" }];
      case "allAttach":
        return [home, { label: "All attachments" }];
      case "tag": {
        const tag = view.id ? tags.find((t) => t.id === view.id) : null;
        return [home, { label: `#${tag?.name ?? "tag"}` }];
      }
      case "folder": {
        if (!view.id) return [home, { label: "Folder" }];
        const byId = new Map<string, Dir>();
        for (const d of dirs) byId.set(d.id, d);
        const chain: Dir[] = [];
        let cursor: Dir | undefined = byId.get(view.id);
        while (cursor && cursor.id !== SYSTEM_IDS.userspace && cursor.id !== SYSTEM_IDS.root) {
          chain.unshift(cursor);
          cursor = cursor.parent ? byId.get(cursor.parent) : undefined;
        }
        const folderCrumbs: Crumb[] = chain.map((d, i) =>
          i === chain.length - 1
            ? { label: d.title }
            : { label: d.title, onClick: () => setView({ kind: "folder", id: d.id }) },
        );
        return [home, ...folderCrumbs];
      }
      default:
        return [{ label: "memolib6" }];
    }
  }, [view, dirs, tags, setView]);

  return (
    <div className="titlebar">
      <Tooltip label="memolib6 home">
        <button
          type="button"
          className="tb-brand"
          aria-label="memolib6 home"
          onClick={() => setView({ kind: "all" })}
        >
          <Library size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </Tooltip>
      <nav className="tb-crumbs" aria-label="breadcrumbs">
        {crumbs.map((c, i) => {
          const isLast = i === crumbs.length - 1;
          return (
            <span key={`${i}-${c.label}`} className="tb-crumb-row">
              {i > 0 ? (
                <ChevronRight
                  size={12}
                  strokeWidth={1.5}
                  className="tb-crumb-sep"
                  aria-hidden="true"
                />
              ) : null}
              {c.onClick && !isLast ? (
                <button type="button" className="tb-crumb tb-crumb-link" onClick={c.onClick}>
                  {c.label}
                </button>
              ) : (
                <span className={`tb-crumb${isLast ? " tb-crumb-current" : ""}`}>{c.label}</span>
              )}
            </span>
          );
        })}
      </nav>
      <div className="tb-search search">
        <Search size={12} strokeWidth={1.5} />
        <input
          data-search
          placeholder="Search memos…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Kbd>⌘K</Kbd>
      </div>
      <div className="tb-actions">
        <TitlebarButton tooltip="New note (⌘N)" onClick={onNewMemo}>
          <Plus size={16} strokeWidth={1.5} />
        </TitlebarButton>
        <TitlebarButton tooltip="Settings (⌘,)" onClick={() => openSettings()}>
          <SettingsIcon size={16} strokeWidth={1.5} />
        </TitlebarButton>
      </div>
    </div>
  );
}
