/// <reference types="vite/client" />

/** Build version, injected by Vite (see vite.config.ts). */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Set by /config.js when the server supplies configuration at runtime. */
interface Window {
  __MEMOLIB6_CONFIG__?: { url?: string; key: string };
}
