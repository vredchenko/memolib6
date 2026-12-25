import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { SYSTEM_IDS } from "@/shared";
import type { HydrateCache } from "../api/bootstrap";
import { HYDRATE_QUERY_KEY, queryClient } from "../api/query-client";
import { Shell } from "../features/shell/Shell";
import { useUiStore, type ViewKind } from "../store/ui";

// Each list route stamps its ViewKind here so the matched route can be mapped
// back to the legacy `view` shape the UI renders from (see app/nav.ts).
declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    viewKind?: ViewKind;
  }
}

interface RouterContext {
  queryClient: QueryClient;
}

// The root owns the whole 3-pane Shell; child routes exist only to own and
// parse the URL (they render nothing of their own). Selection lives entirely in
// the path, derived back into `view`/`selectedMemoId` by app/nav.ts.
const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Shell,
});

// `P extends string` keeps each path a string *literal* (not widened to
// `string`), so the router learns "/pinned", "/dir/$dirId", … as typed routes
// and `router.navigate({ to })` calls in app/nav.ts type-check.
const list = <P extends string>(path: P, viewKind: ViewKind) =>
  createRoute({ getParentRoute: () => rootRoute, path, staticData: { viewKind } });

const allRoute = list("/", "all");
const pinnedRoute = list("/pinned", "pinned");
const starredRoute = list("/starred", "starred");
const tagsRoute = list("/tags", "allTags");
const assetsRoute = list("/assets", "allAttach");
const trashRoute = list("/trash", "trash");
const dirRoute = list("/dir/$dirId", "folder");
const tagRoute = list("/tag/$tagId", "tag");

// Settings is a full-page main-area view (#92): while `/settings` is matched the
// derived view is "settings" and the Shell dispatches SettingsPage. Closing
// (X / Esc / back) pops history back to the previous view.
const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  staticData: { viewKind: "settings" },
});

// An open memo is the *editor's* selection. It rides as an optional
// `memo/$memoId` child under each editor-bearing list (`/dir/$dirId/memo/$id`,
// `/pinned/memo/$id`, …) plus a standalone `/memo/$id` (= All + memo, the
// "opened by id" form). The CHILD is authoritative: if the list (parent) part
// doesn't actually contain the memo, we normalize to `/memo/$id` — same as
// opening it by id. A missing/trashed memo bounces home.
function requireMemo(qc: QueryClient, memoId: string) {
  const cache = qc.getQueryData<HydrateCache>(HYDRATE_QUERY_KEY);
  const memo = cache?.memos.find((m) => m.id === memoId && m.deletedAt === undefined);
  if (!memo || !cache) {
    useUiStore.getState().toast("That note no longer exists", "error");
    throw redirect({ to: "/" });
  }
  return { cache, memo };
}

// Parent doesn't contain the child → behave as if opened by id.
function normalizeToMemo(memoId: string): never {
  throw redirect({ to: "/memo/$memoId", params: { memoId } });
}

function folderContains(cache: HydrateCache, memoParent: string, dirId: string): boolean {
  if (!cache.dirs.some((d) => d.id === dirId)) return false; // invalid folder
  const byId = new Map(cache.dirs.map((d) => [d.id, d]));
  const seen = new Set<string>();
  let cur: string | null = memoParent || null;
  while (cur && !seen.has(cur)) {
    if (cur === dirId) return true; // dirId is an ancestor (or the parent) of the memo
    seen.add(cur);
    cur = byId.get(cur)?.parent ?? null;
  }
  return false;
}

function taggedWith(cache: HydrateCache, memoId: string, tagId: string): boolean {
  return cache.rels.some((r) => r.type === "tagged_as" && r.from === memoId && r.to === tagId);
}

const pinnedMemoRoute = createRoute({
  getParentRoute: () => pinnedRoute,
  path: "memo/$memoId",
  loader: ({ context, params }) => {
    const { memo } = requireMemo(context.queryClient, params.memoId);
    if (!memo.pinned) normalizeToMemo(params.memoId);
    return null;
  },
});
const starredMemoRoute = createRoute({
  getParentRoute: () => starredRoute,
  path: "memo/$memoId",
  loader: ({ context, params }) => {
    const { cache } = requireMemo(context.queryClient, params.memoId);
    if (!taggedWith(cache, params.memoId, SYSTEM_IDS.tagStarred)) normalizeToMemo(params.memoId);
    return null;
  },
});
const dirMemoRoute = createRoute({
  getParentRoute: () => dirRoute,
  path: "memo/$memoId",
  loader: ({ context, params }) => {
    const { cache, memo } = requireMemo(context.queryClient, params.memoId);
    if (!folderContains(cache, memo.parent, params.dirId)) normalizeToMemo(params.memoId);
    return null;
  },
});
const tagMemoRoute = createRoute({
  getParentRoute: () => tagRoute,
  path: "memo/$memoId",
  loader: ({ context, params }) => {
    const { cache } = requireMemo(context.queryClient, params.memoId);
    if (!taggedWith(cache, params.memoId, params.tagId)) normalizeToMemo(params.memoId);
    return null;
  },
});

// Standalone /memo/$id (no list segment) → All list + memo open. All contains
// every memo, so this form is always valid — it's the normalize target above.
const allMemoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/memo/$memoId",
  staticData: { viewKind: "all" },
  loader: ({ context, params }) => {
    requireMemo(context.queryClient, params.memoId);
    return null;
  },
});

// Catch-all: any unmatched path bounces home. The redirect lives in a loader
// (not a notFoundComponent) because the Shell root renders no <Outlet/>, so a
// not-found *component* would never mount — but loaders always run.
const catchAllRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "$",
  loader: () => {
    throw redirect({ to: "/" });
  },
});

const routeTree = rootRoute.addChildren([
  allRoute,
  pinnedRoute.addChildren([pinnedMemoRoute]),
  starredRoute.addChildren([starredMemoRoute]),
  tagsRoute,
  assetsRoute,
  trashRoute,
  dirRoute.addChildren([dirMemoRoute]),
  tagRoute.addChildren([tagMemoRoute]),
  settingsRoute,
  allMemoRoute,
  catchAllRoute,
]);

export const router = createRouter({
  routeTree,
  context: { queryClient },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
