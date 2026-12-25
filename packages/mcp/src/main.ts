// Entry point: serves the tools to one MCP client over standard input and
// output. Standard output carries the protocol, so anything meant for a
// person goes to standard error.

import { serveStdio } from "@modelcontextprotocol/server/stdio";
import pkg from "../package.json" with { type: "json" };
import { type Config, readConfig } from "./config";
import { type Client, createLibrary, signIn } from "./library";
import { createServer } from "./server";

// The one thing it will say on standard output that is not the protocol.
if (process.argv.includes("--version")) {
  console.log(pkg.version);
  process.exit(0);
}

let config: Config;
try {
  config = readConfig(process.env);
} catch (error) {
  console.error(`memolib6-mcp: ${(error as Error).message}`);
  process.exit(1);
}

// Sign in on first use, not at start: a wrong password then reaches the
// agent as the answer to its first tool call, where it will be seen, and not
// only as a process that died. A failed attempt is not remembered.
let session: Promise<Client> | undefined;
function connect(): Promise<Client> {
  session ??= signIn(config).catch((error) => {
    session = undefined;
    throw error;
  });
  return session;
}

const library = createLibrary(connect);

serveStdio(() => createServer(library), {
  onerror: (error) => console.error(`memolib6-mcp: ${error.message}`),
});

// The session's refresh timer would keep the process alive after the client
// has gone.
process.stdin.on("end", () => process.exit(0));
process.stdin.on("close", () => process.exit(0));
