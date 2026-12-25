import { useRouterState } from "@tanstack/react-router";
import { SYSTEM_IDS } from "@/shared";
import type { View, ViewKind } from "../store/ui";
import { router } from "./routes";

// The router is the single source of truth for navigation. The rest of the UI
// still reads the legacy `view` / `selectedMemoId` shape — these helpers derive
// that shape from the matched route (reads) and translate it back into
// type-safe navigation (writes).
//
// A list and an open memo are ORTHOGONAL: the list comes from the path's list
// segment (`/dir/$dirId`, `/pinned`, …), the open memo from an optional
// `memo/$memoId` child. They need not agree and are never canonicalized.

type DerivedMatch = {
  staticData: { viewKind?: ViewKind };
  params: Record<string, string | undefined>;
};

// Matched route chain -> { view (the list), selectedMemoId (the open memo) }.
// Scans the chain because the list lives on an ancestor (e.g. `/dir/$dirId`)
// while the memo lives on its child (`memo/$memoId`).
function deriveView(matches: readonly DerivedMatch[]): {
  view: View;
  selectedMemoId: string | null;
} {
  let viewKind: ViewKind | undefined;
  let dirId: string | undefined;
  let tagId: string | undefined;
  let memoId: string | undefined;
  for (const m of matches) {
    if (m.staticData?.viewKind) viewKind = m.staticData.viewKind;
    if (m.params?.dirId) dirId = m.params.dirId;
    if (m.params?.tagId) tagId = m.params.tagId;
    if (m.params?.memoId) memoId = m.params.memoId;
  }

  const selectedMemoId = memoId ?? null;
  const kind = viewKind ?? "all";
  if (kind === "folder" && dirId) return { view: { kind, id: dirId }, selectedMemoId };
  if (kind === "tag" && tagId) {
    // Pinned/Starred are built-in (system) tags. The generic /tag/$tagId route
    // accepts their ids too, normalizing to the dedicated views so the title
    // and sidebar highlight match `/pinned` / `/starred`.
    if (tagId === SYSTEM_IDS.tagPinned) return { view: { kind: "pinned" }, selectedMemoId };
    if (tagId === SYSTEM_IDS.tagStarred) return { view: { kind: "starred" }, selectedMemoId };
    return { view: { kind, id: tagId }, selectedMemoId };
  }
  return { view: { kind }, selectedMemoId };
}

function matchesOf(matches: unknown): readonly DerivedMatch[] {
  return matches as readonly DerivedMatch[];
}

// ── reactive hooks (re-render on navigation, incl. browser back/forward) ──
export function useView(): View {
  return useRouterState({ select: (s) => deriveView(matchesOf(s.matches)).view });
}

export function useSelectedMemoId(): string | null {
  return useRouterState({ select: (s) => deriveView(matchesOf(s.matches)).selectedMemoId });
}

// ── imperative reads/writes (for store actions + non-React useHotkeys) ──
export function getView(): View {
  return deriveView(matchesOf(router.state.matches)).view;
}

export function getSelectedMemoId(): string | null {
  return deriveView(matchesOf(router.state.matches)).selectedMemoId;
}

// Navigate to a list (no open memo). Dropping the memo segment is how
// setView preserves its clear-the-open-memo semantics.
export function navView(view: View): void {
  switch (view.kind) {
    case "all":
      void router.navigate({ to: "/" });
      return;
    case "pinned":
      void router.navigate({ to: "/pinned" });
      return;
    case "starred":
      void router.navigate({ to: "/starred" });
      return;
    case "allTags":
      void router.navigate({ to: "/tags" });
      return;
    case "allAttach":
      void router.navigate({ to: "/assets" });
      return;
    case "trash":
      void router.navigate({ to: "/trash" });
      return;
    case "folder":
      void router.navigate({ to: "/dir/$dirId", params: { dirId: view.id ?? "" } });
      return;
    case "tag":
      void router.navigate({ to: "/tag/$tagId", params: { tagId: view.id ?? "" } });
      return;
  }
}

// Open a memo while keeping a given list. Editor-less lists (tags/assets)
// fall back to the standalone /memo/$id (= All + memo).
export function navOpenMemoInView(view: View, id: string): void {
  switch (view.kind) {
    case "pinned":
      void router.navigate({ to: "/pinned/memo/$memoId", params: { memoId: id } });
      return;
    case "starred":
      void router.navigate({ to: "/starred/memo/$memoId", params: { memoId: id } });
      return;
    case "folder":
      if (view.id) {
        void router.navigate({
          to: "/dir/$dirId/memo/$memoId",
          params: { dirId: view.id, memoId: id },
        });
        return;
      }
      break;
    case "tag":
      if (view.id) {
        void router.navigate({
          to: "/tag/$tagId/memo/$memoId",
          params: { tagId: view.id, memoId: id },
        });
        return;
      }
      break;
  }
  void router.navigate({ to: "/memo/$memoId", params: { memoId: id } });
}

// Open (id) the memo in the CURRENT list, or deselect (null) back to the list.
export function navSelectMemo(id: string | null): void {
  if (!id) {
    navView(getView());
    return;
  }
  navOpenMemoInView(getView(), id);
}

export function navSettings(): void {
  void router.navigate({ to: "/settings" });
}

export function navCloseSettings(): void {
  router.history.back();
}
