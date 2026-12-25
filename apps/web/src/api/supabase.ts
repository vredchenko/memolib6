import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Two sources of configuration. A server that fronts both the app and the
// Supabase APIs (the quick-start stack) supplies the key at runtime through
// /config.js, and the URL defaults to the page's own origin. Otherwise the
// values are baked in at build time from the environment.
const runtime = window.__MEMOLIB6_CONFIG__;
const url = runtime ? (runtime.url ?? window.location.origin) : import.meta.env.VITE_SUPABASE_URL;
const key = runtime?.key ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    "VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are not set. Copy .env.example to .env and fill them in from `bun run db:status`.",
  );
}

// The publishable key identifies the app, not a user. What a request may do
// is decided in the database, by row-level security, from the signed-in
// user's session.
export const supabase = createClient<Database>(url, key);
