import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// The version shown in the status bar and About: the nearest git tag, or the
// short commit hash, or "dev" outside a git checkout.
function appVersion(): string {
  try {
    return execSync("git describe --tags --always --dirty", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

export default defineConfig(({ mode }) => {
  // .env lives at the repository root, shared with the scripts there.
  const envDir = fileURLToPath(new URL("../..", import.meta.url));
  const env = loadEnv(mode, envDir, "");

  return {
    envDir,
    plugins: [react()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    define: {
      __APP_VERSION__: JSON.stringify(env.MEMOLIB_VERSION ?? appVersion()),
    },
    server: {
      host: env.WEBUI_HOST ?? "127.0.0.1",
      port: env.WEBUI_PORT ? Number(env.WEBUI_PORT) : 5601,
      strictPort: true,
    },
  };
});
