import { useEffect } from "react";
import { SYSTEM_IDS } from "@/shared";
import { useDirs } from "../../api/client";
import { useView } from "../../app/nav";
import { useHotkeys } from "../../hooks/useHotkeys";
import { useTweaksStore } from "../../store/tweaks";
import { useUiStore } from "../../store/ui";
import { AttachmentsView } from "../attachments-view/AttachmentsView";
import { EditorPane } from "../editor/EditorPane";
import { NoteList } from "../note-list/NoteList";
import { ConfirmDialog } from "../overlays/ConfirmDialog";
import { ContextMenu } from "../overlays/ContextMenu";
import { Toasts } from "../overlays/Toasts";
import { SettingsPage } from "../settings/SettingsPage";
import { Sidebar } from "../sidebar/Sidebar";
import { TagPanel } from "../tags-view/TagPanel";
import { TagsView } from "../tags-view/TagsView";
import { TrashView } from "../trash-view/TrashView";
import { Statusbar } from "./Statusbar";
import { Titlebar } from "./Titlebar";

export function Shell() {
  const view = useView();
  const dirs = useDirs();
  const openFolders = useUiStore((s) => s.openFolders);
  const setOpenFolders = useUiStore((s) => s.setOpenFolders);
  const tweaks = useTweaksStore();

  useEffect(() => {
    // The whole look (neutrals, accent, fonts, density, shadows) is token-driven
    // off data-theme (see tokens.css); only the user-sized widths and editor
    // font size are pushed as inline custom properties (#63).
    const root = document.documentElement;
    root.dataset.theme = tweaks.theme;
    root.style.setProperty("--pane-sidebar", `${tweaks.sidebarWidth}px`);
    root.style.setProperty("--pane-list", `${tweaks.listWidth}px`);
    root.style.setProperty("--editor-fs", `${tweaks.editorFontSize}px`);
  }, [tweaks.theme, tweaks.sidebarWidth, tweaks.listWidth, tweaks.editorFontSize]);

  useHotkeys();

  // Deep-linking into a nested folder/memo should reveal its ancestors in the
  // sidebar tree. Expand the chain from the current folder's parent up to the
  // userspace root. Idempotent set-union, so safe to re-run on every nav.
  // biome-ignore lint/correctness/useExhaustiveDependencies: openFolders is unioned into, not read as a dep — including it would loop.
  useEffect(() => {
    if (view.kind !== "folder" || !view.id) return;
    const byId = new Map(dirs.map((d) => [d.id, d]));
    const next = new Set(openFolders);
    let changed = false;
    let cur = byId.get(view.id)?.parent ?? null;
    while (cur && cur !== SYSTEM_IDS.userspace && cur !== SYSTEM_IDS.root) {
      if (!next.has(cur)) {
        next.add(cur);
        changed = true;
      }
      cur = byId.get(cur)?.parent ?? null;
    }
    if (changed) setOpenFolders(next);
  }, [view, dirs, setOpenFolders]);

  const wide =
    view.kind === "allTags" ||
    view.kind === "allAttach" ||
    view.kind === "trash" ||
    view.kind === "settings";

  return (
    <div className="app">
      <Titlebar />
      <div
        className="main"
        style={{
          gridTemplateColumns: wide
            ? `var(--pane-sidebar) 1fr`
            : `var(--pane-sidebar) var(--pane-list) 1fr`,
        }}
      >
        <Sidebar />
        {!wide && <NoteList />}
        <MainArea />
      </div>
      <Statusbar />

      <ContextMenu />
      <ConfirmDialog />
      <Toasts />
      <TagPanel />
    </div>
  );
}

function MainArea() {
  const view = useView();
  if (view.kind === "allTags") return <TagsView />;
  if (view.kind === "allAttach") return <AttachmentsView />;
  if (view.kind === "trash") return <TrashView />;
  if (view.kind === "settings") return <SettingsPage />;
  return <EditorPane />;
}
