import { describe, expect, test } from "bun:test";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { readConfig } from "../src/config";
import { type Library, LibraryError } from "../src/library";
import { createServer } from "../src/server";
import { READ_TOOL_NAMES } from "../src/tools";

const memo = { id: "m1", title: "Flatbread", path: ["Kitchen"], tags: ["recipe"], updatedAt: "x" };

// A library that answers from memory, so these tests need no database.
const library: Library = {
  search: async (query, limit) => [{ ...memo, excerpt: `${query}/${limit}` }],
  readMemo: async (id) => {
    if (id !== "m1") throw new LibraryError("not_found", `There is no memo with id ${id}.`);
    return { ...memo, body: "# Flatbread", createdAt: "x", attachments: [] };
  },
  listFolder: async () => ({
    folder: { id: "top", title: "Library", path: [] },
    folders: [],
    memos: [memo],
  }),
  listTags: async () => [],
  listMemosByTag: async () => {
    throw new Error("the database fell over");
  },
};

async function connect(): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(library).connect(serverSide);
  const client = new Client({ name: "test", version: "0" });
  await client.connect(clientSide);
  return client;
}

describe("the tools", () => {
  test("only the read tools are offered, and each says it is read-only", async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...READ_TOOL_NAMES].sort());
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.description).toBeTruthy();
    }
  });

  test("search passes the query on, with a default limit", async () => {
    const res = await (await connect()).callTool({
      name: "search_memos",
      arguments: { query: "flour" },
    });
    expect(res.structuredContent).toEqual({ memos: [{ ...memo, excerpt: "flour/10" }] });
  });

  test("a result is given as text as well as structured", async () => {
    const res = await (await connect()).callTool({ name: "read_memo", arguments: { id: "m1" } });
    const content = res.content as { type: string; text: string }[];
    expect(JSON.parse(content[0]!.text)).toEqual(res.structuredContent);
    expect((res.structuredContent as { body: string }).body).toBe("# Flatbread");
  });

  test("something missing is a tool error in words, not a protocol failure", async () => {
    const res = await (await connect()).callTool({ name: "read_memo", arguments: { id: "nope" } });
    expect(res.isError).toBe(true);
    expect((res.content as { text: string }[])[0]!.text).toBe("There is no memo with id nope.");
  });

  test("input is validated before it reaches the library", async () => {
    const res = await (await connect()).callTool({
      name: "search_memos",
      arguments: { query: "x", limit: 500 },
    });
    expect(res.isError).toBe(true);
  });
});

describe("configuration", () => {
  test("names what is missing", () => {
    expect(() => readConfig({ MEMOLIB6_URL: "http://x" })).toThrow(
      /MEMOLIB6_PUBLISHABLE_KEY, MEMOLIB6_EMAIL, MEMOLIB6_PASSWORD/,
    );
  });
});
