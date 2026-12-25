// The real server, started as a process and spoken to over standard input
// and output, against a running Supabase stack with the demo seed loaded.
//
// What it proves is the point of the design: the server reaches the database
// as the account it was given, so it finds that account's memos and nobody
// else's.
//
// Not collected by `bun test` (the name has no `.test.`): it needs the stack.
// Run it with `bun run test:mcp` from the repository root.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/database";

const repoRoot = join(import.meta.dir, "../../..");

/** The publishable key the web app uses locally, from the repository's `.env`. */
function keyFromDotEnv(): string {
  try {
    const env = readFileSync(join(repoRoot, ".env"), "utf8");
    return env.match(/^VITE_SUPABASE_PUBLISHABLE_KEY=(.*)$/m)?.[1]?.trim() ?? "";
  } catch {
    return "";
  }
}

const URL = process.env.MEMOLIB6_URL ?? "http://127.0.0.1:54321";
const KEY = process.env.MEMOLIB6_PUBLISHABLE_KEY || keyFromDotEnv();
const OWNER = { email: "owner@example.com", password: "local-dev-password" };
const OTHER = { email: `mcp-${Date.now()}@example.com`, password: "a-long-enough-password" };
const SECRET_WORD = `zyxquorn${Date.now()}`;

// The source under Bun, unless told to test a built form of the server:
// MEMOLIB6_MCP_SERVER="node packages/mcp/dist/main.js", or a `docker run -i`
// line that passes the four MEMOLIB6_* variables through with `-e`.
const [COMMAND, ...ARGS] = process.env.MEMOLIB6_MCP_SERVER?.split(" ").filter(Boolean) ?? [
  process.execPath,
  join(import.meta.dir, "../src/main.ts"),
];

/** Starts the server as one account and connects a client to it. */
async function serveAs(account: { email: string; password: string }): Promise<Client> {
  const client = new Client({ name: "integration-test", version: "0" });
  await client.connect(
    new StdioClientTransport({
      command: COMMAND!,
      args: ARGS,
      cwd: repoRoot,
      env: {
        PATH: process.env.PATH ?? "",
        MEMOLIB6_URL: URL,
        MEMOLIB6_PUBLISHABLE_KEY: KEY,
        MEMOLIB6_EMAIL: account.email,
        MEMOLIB6_PASSWORD: account.password,
      },
      stderr: "inherit",
    }),
  );
  return client;
}

async function call<T>(client: Client, name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  return {
    isError: res.isError === true,
    data: res.structuredContent as T,
    text: (res.content as { text: string }[])[0]?.text ?? "",
  };
}

type Memos = { memos: { id: string; title: string; path: string[]; excerpt?: string }[] };

describe("the server, against a real stack", () => {
  let other: SupabaseClient<Database>;
  let otherMemoId: string;
  let asOwner: Client;
  let asOther: Client;

  beforeAll(async () => {
    if (!KEY) throw new Error("Set MEMOLIB6_PUBLISHABLE_KEY, or add the key to the repo's .env");

    // A second account, with one memo of its own, made the way the web app
    // would make it.
    other = createClient<Database>(URL, KEY, { auth: { persistSession: false } });
    const signedUp = await other.auth.signUp(OTHER);
    if (signedUp.error) throw signedUp.error;
    const tree = await other.rpc("hydrate");
    if (tree.error) throw tree.error;
    const top = (tree.data as { system: { userspace: string } }).system.userspace;
    const made = await other.rpc("create_memo", {
      title: "Private to the other account",
      parent: top,
      body: `Only one account should ever find the word ${SECRET_WORD}.`,
    });
    if (made.error) throw made.error;
    otherMemoId = made.data.id;

    [asOwner, asOther] = await Promise.all([serveAs(OWNER), serveAs(OTHER)]);
  });

  afterAll(async () => {
    await Promise.all([asOwner?.close(), asOther?.close()]);
    // Deletes the second account and, through its foreign keys, its memo.
    await other?.rpc("delete_account");
  });

  test("searches the account's memos and reads one", async () => {
    const found = await call<Memos>(asOwner, "search_memos", { query: "flour yoghurt" });
    expect(found.isError).toBe(false);
    const hit = found.data.memos[0]!;
    expect(hit.excerpt).toContain("flour");
    // The highlight marks the web app uses are not passed on.
    expect(hit.excerpt).not.toMatch(/[\uE000\uE001]/);

    const memo = await call<{ title: string; body: string }>(asOwner, "read_memo", { id: hit.id });
    expect(memo.data.title).toBe(hit.title);
    expect(memo.data.body).toContain("300 g plain flour");
  });

  test("browses folders from the top of the library", async () => {
    type Listing = { folder: { title: string }; folders: { id: string; title: string }[] } & Memos;
    const top = await call<Listing>(asOwner, "list_folder");
    expect(top.data.folder.title).toBe("Library");
    expect(top.data.folders.length).toBeGreaterThan(0);

    const first = top.data.folders[0]!;
    const inside = await call<Listing>(asOwner, "list_folder", { id: first.id });
    expect(inside.data.folder.title).toBe(first.title);
    for (const memo of inside.data.memos) expect(memo.path).toEqual([first.title]);
  });

  test("lists tags, and the memos under one", async () => {
    type Tags = { tags: { name: string; system: boolean; memoCount: number }[] };
    const { data } = await call<Tags>(asOwner, "list_tags");
    expect(data.tags.filter((t) => t.system).map((t) => t.name)).toEqual(["pinned", "starred"]);
    const used = data.tags.find((t) => !t.system && t.memoCount > 0)!;
    const tagged = await call<Memos>(asOwner, "list_memos_by_tag", {
      tag: used.name.toUpperCase(),
    });
    expect(tagged.data.memos).toHaveLength(used.memoCount);
  });

  test("an account finds its own memo", async () => {
    const found = await call<Memos>(asOther, "search_memos", { query: SECRET_WORD });
    expect(found.data.memos.map((m) => m.id)).toEqual([otherMemoId]);
  });

  test("one account cannot find, read or list another's memo", async () => {
    const found = await call<Memos>(asOwner, "search_memos", { query: SECRET_WORD });
    expect(found.data.memos).toEqual([]);

    const read = await call(asOwner, "read_memo", { id: otherMemoId });
    expect(read.isError).toBe(true);
    expect(read.text).toBe(`There is no memo with id ${otherMemoId}.`);

    // And the other way: the new account's library has none of the demo memos.
    const top = await call<Memos>(asOther, "list_folder");
    expect(top.data.memos.map((m) => m.id)).toEqual([otherMemoId]);
    const demo = await call<Memos>(asOther, "search_memos", { query: "flour" });
    expect(demo.data.memos).toEqual([]);
  });

  test("an id that is not an id is simply not found", async () => {
    const read = await call(asOwner, "read_memo", { id: "not-a-uuid" });
    expect(read.isError).toBe(true);
    expect(read.text).toBe("There is no memo with id not-a-uuid.");
  });

  test("a wrong password is reported by the first tool call", async () => {
    const client = await serveAs({ email: OWNER.email, password: "wrong" });
    const res = await call(client, "list_tags");
    await client.close();
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Could not sign in");
  });
});
