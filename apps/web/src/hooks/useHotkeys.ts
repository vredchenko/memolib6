import { useEffect } from "react";
import { SYSTEM_IDS } from "@/shared";
import { api } from "../api/client";
import { getSelectedMemoId, getView, navCloseSettings } from "../app/nav";
import { router } from "../app/routes";
import { useUiStore } from "../store/ui";

export function useHotkeys() {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.getAttribute("contenteditable") === "true";

      const meta = e.metaKey || e.ctrlKey;
      const ui = useUiStore.getState();

      // Esc — universal close
      if (e.key === "Escape") {
        if (ui.confirm) {
          ui.closeConfirm();
          e.preventDefault();
          return;
        }
        if (ui.ctxMenu) {
          ui.closeCtxMenu();
          e.preventDefault();
          return;
        }
        if (router.state.location.pathname === "/settings") {
          navCloseSettings();
          e.preventDefault();
          return;
        }
        if (ui.renamingId) {
          ui.setRenaming(null);
          e.preventDefault();
          return;
        }
        if (ui.search) {
          ui.setSearch("");
          e.preventDefault();
          return;
        }
      }

      if (!meta) return;

      const k = e.key.toLowerCase();

      // ⌘N — new memo
      if (k === "n" && !e.shiftKey) {
        e.preventDefault();
        const view = getView();
        const parent = view.kind === "folder" && view.id ? view.id : SYSTEM_IDS.userspace;
        void api.memos
          .create({ title: "Untitled", parent })
          .then((m) => ui.selectMemo(m.id))
          .catch((err) => ui.toast(`Failed: ${err instanceof Error ? err.message : "unknown"}`));
        return;
      }

      // ⌘⇧N — new dir
      if (k === "n" && e.shiftKey) {
        e.preventDefault();
        const view = getView();
        const parent = view.kind === "folder" && view.id ? view.id : SYSTEM_IDS.userspace;
        void api.dirs
          .create({ title: "New folder", parent })
          .catch((err) => ui.toast(`Failed: ${err instanceof Error ? err.message : "unknown"}`));
        return;
      }

      // ⌘K — focus search
      if (k === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("input[data-search]")?.focus();
        return;
      }

      // ⌘, — settings
      if (e.key === ",") {
        e.preventDefault();
        ui.openSettings();
        return;
      }

      // ⌘⌫ — delete selected memo (permanent; confirm first)
      if ((e.key === "Backspace" || e.key === "Delete") && !inField) {
        const selectedMemoId = getSelectedMemoId();
        if (selectedMemoId) {
          e.preventDefault();
          ui.ask({
            title: "Delete permanently?",
            body: "This note will be permanently deleted. This cannot be undone.",
            danger: true,
            confirmLabel: "Delete",
            onConfirm: () => {
              void api.memos
                .delete(selectedMemoId)
                .then(() => ui.selectMemo(null))
                .catch((err) => ui.toast((err as Error).message, "error"));
            },
          });
        }
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
}
