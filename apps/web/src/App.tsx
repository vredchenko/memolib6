import { TooltipProvider } from "@memolib6/ui";
import { useQuery } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { useSession } from "./api/auth";
import { fetchHydrate } from "./api/bootstrap";
import { HYDRATE_QUERY_KEY } from "./api/query-client";
import { router } from "./app/routes";
import { LoginScreen } from "./features/auth/LoginScreen";

export function App() {
  const session = useSession();
  if (session === undefined) return <BootScreen text="Starting…" />;
  return <TooltipProvider>{session === null ? <LoginScreen /> : <Library />}</TooltipProvider>;
}

function Library() {
  const hydrate = useQuery({
    queryKey: HYDRATE_QUERY_KEY,
    queryFn: fetchHydrate,
  });

  if (hydrate.isPending) return <BootScreen text="Loading your library…" />;
  if (hydrate.isError) {
    const message = hydrate.error instanceof Error ? hydrate.error.message : String(hydrate.error);
    return (
      <BootScreen
        text="Unable to load the library"
        detail={`${message}\n\nIs Supabase running? Try: bun run db:start`}
      />
    );
  }
  // Mount the router only after hydrate succeeds, so route loaders and the
  // view-derivation hooks can read the populated cache synchronously.
  return <RouterProvider router={router} />;
}

function BootScreen({ text, detail }: { text: string; detail?: string }) {
  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1rem",
        fontFamily: "system-ui, sans-serif",
        color: "var(--text, #222)",
      }}
    >
      <div style={{ fontSize: "1.1rem" }}>{text}</div>
      {detail !== undefined ? (
        <pre
          style={{
            maxWidth: "60ch",
            opacity: 0.7,
            fontSize: "0.9rem",
            whiteSpace: "pre-wrap",
          }}
        >
          {detail}
        </pre>
      ) : null}
    </div>
  );
}
