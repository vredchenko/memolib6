import { create } from "zustand";
import { navCloseSettings, navSelectMemo, navSettings, navView } from "../app/nav";

export type ViewKind =
  "all" | "pinned" | "starred" | "folder" | "tag" | "allTags" | "allAttach" | "trash" | "settings";

export interface View {
  kind: ViewKind;
  id?: string;
}

export interface CtxMenuItem {
  label?: string;
  icon?: string;
  onSelect?: () => void;
  danger?: boolean;
  separator?: boolean;
  disabled?: boolean;
}

export interface CtxMenu {
  x: number;
  y: number;
  items: CtxMenuItem[];
}

export interface ConfirmRequest {
  title: string;
  body: string;
  danger?: boolean;
  onConfirm: () => void;
  confirmLabel?: string;
  /**
   * Trigger element to anchor the confirm popover to (pass `e.currentTarget`
   * from a button). When omitted — keyboard (⌘⌫) or context-menu deletes, where
   * no live trigger element exists — the popover renders as a centered card.
   */
  anchor?: HTMLElement | null;
}

export interface Toast {
  id: string;
  msg: string;
  kind?: "info" | "error";
}

export interface DragInfo {
  kind: "dir" | "memo" | "asset";
  id: string;
}

export type TagModalRequest = { mode: "create" } | { mode: "edit"; tagId: string };

export type EditorMode = "edit" | "preview";

interface UiState {
  // Navigation (`view`, `selectedMemoId`) is NOT stored here — the URL is the
  // source of truth. Read it via useView()/useSelectedMemoId() from app/nav.ts;
  // the setView/selectMemo actions below navigate the router.
  openFolders: Set<string>;
  renamingId: string | null;
  search: string;
  drag: DragInfo | null;
  ctxMenu: CtxMenu | null;
  confirm: ConfirmRequest | null;
  toasts: Toast[];
  settingsTab: string;
  tagModal: TagModalRequest | null;
  editorMode: EditorMode;
}

interface UiActions {
  setView: (v: View) => void;
  selectMemo: (id: string | null) => void;
  toggleFolder: (id: string) => void;
  setOpenFolders: (next: Set<string>) => void;
  setRenaming: (id: string | null) => void;
  setSearch: (q: string) => void;
  setEditorMode: (m: EditorMode) => void;
  setDrag: (d: DragInfo | null) => void;
  openCtxMenu: (m: CtxMenu) => void;
  closeCtxMenu: () => void;
  ask: (c: ConfirmRequest) => void;
  closeConfirm: () => void;
  toast: (msg: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: string) => void;
  openSettings: (tab?: string) => void;
  closeSettings: () => void;
  setSettingsTab: (tab: string) => void;
  openTagModal: (req: TagModalRequest) => void;
  closeTagModal: () => void;
}

let toastSeq = 0;

export const useUiStore = create<UiState & UiActions>((set, get) => ({
  openFolders: new Set<string>(),
  renamingId: null,
  search: "",
  drag: null,
  ctxMenu: null,
  confirm: null,
  toasts: [],
  settingsTab: "appearance",
  tagModal: null,
  // Normalize on read: only "preview" means preview. Anything else — the
  // default, or a stale "split"/"source" persisted by the old three-mode
  // scaffold (#59) — folds to edit. The next setEditorMode overwrites the key.
  editorMode:
    typeof localStorage !== "undefined" && localStorage.getItem("memolib:editorMode") === "preview"
      ? "preview"
      : "edit",

  setView: (view) => navView(view),
  selectMemo: (id) => navSelectMemo(id),
  setEditorMode: (editorMode) => {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("memolib:editorMode", editorMode);
    }
    set({ editorMode });
  },
  toggleFolder: (id) => {
    const next = new Set(get().openFolders);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set({ openFolders: next });
  },
  setOpenFolders: (next) => set({ openFolders: next }),
  setRenaming: (id) => set({ renamingId: id }),
  setSearch: (q) => set({ search: q }),
  setDrag: (d) => set({ drag: d }),
  openCtxMenu: (m) => set({ ctxMenu: m }),
  closeCtxMenu: () => set({ ctxMenu: null }),
  ask: (c) => set({ confirm: c }),
  closeConfirm: () => set({ confirm: null }),
  toast: (msg, kind) => {
    const id = `t-${++toastSeq}`;
    const t: Toast = kind !== undefined ? { id, msg, kind } : { id, msg };
    set({ toasts: [...get().toasts, t] });
    setTimeout(() => get().dismissToast(id), 4000);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  openSettings: (tab) => {
    if (tab) set({ settingsTab: tab });
    navSettings();
  },
  closeSettings: () => navCloseSettings(),
  setSettingsTab: (tab) => set({ settingsTab: tab }),
  openTagModal: (req) => set({ tagModal: req }),
  closeTagModal: () => set({ tagModal: null }),
}));
