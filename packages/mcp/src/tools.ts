// The tools an agent is offered. They are defined against `Library`, not
// against a transport, so the same set can be served over standard input and
// output today and over HTTP later.
//
// Only read tools exist. Write tools are a later stage and will be offered
// only when turned on (docs/decisions/0009-mcp-server-acts-as-a-user.md).

import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type Library, LibraryError } from "./library";

const folderSummary = z.object({
  id: z.string(),
  title: z.string(),
  path: z.array(z.string()).describe("Titles of the enclosing folders, outermost first"),
});

const memoSummary = z.object({
  id: z.string(),
  title: z.string(),
  path: z.array(z.string()).describe("Titles of the folders the memo sits in, outermost first"),
  tags: z.array(z.string()),
  updatedAt: z.string(),
});

const tagSummary = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  system: z.boolean().describe("True for Pinned and Starred, which every library has"),
  memoCount: z.number(),
});

// Nothing these tools do changes the library or reaches beyond it.
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function result<T extends Record<string, unknown>>(value: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
    structuredContent: value,
  };
}

/** Failures the agent can act on come back as tool errors, in words. */
async function answer<T extends Record<string, unknown>>(run: () => Promise<T>) {
  try {
    return result(await run());
  } catch (error) {
    if (!(error instanceof LibraryError)) throw error;
    return { content: [{ type: "text" as const, text: error.message }], isError: true };
  }
}

export const READ_TOOL_NAMES = [
  "search_memos",
  "read_memo",
  "list_folder",
  "list_tags",
  "list_memos_by_tag",
] as const;

export function registerReadTools(server: McpServer, library: Library): void {
  server.registerTool(
    "search_memos",
    {
      title: "Search memos",
      description:
        'Full-text search over the titles and bodies of the memos in the library. Every word must match; the start of a word is enough, and word forms match ("rolled" finds "roll"). Returns the best matches first, each with a short excerpt. Use read_memo to get a memo\'s full text.',
      inputSchema: z.object({
        query: z.string().min(1).describe("Words to look for"),
        limit: z.number().int().min(1).max(50).default(10).describe("Most results to return"),
      }),
      outputSchema: z.object({
        memos: z.array(memoSummary.extend({ excerpt: z.string() })),
      }),
      annotations: READ_ONLY,
    },
    ({ query, limit }) => answer(async () => ({ memos: await library.search(query, limit) })),
  );

  server.registerTool(
    "read_memo",
    {
      title: "Read a memo",
      description:
        "The full Markdown text of one memo, with its folder path, tags and the names of its attachments. Takes the memo's id, as returned by the other tools.",
      inputSchema: z.object({ id: z.string().describe("The memo's id") }),
      outputSchema: memoSummary.extend({
        body: z.string().describe("The memo's text, in Markdown"),
        createdAt: z.string(),
        attachments: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            mime: z.string().nullable(),
            size: z.number().describe("Size in bytes"),
          }),
        ),
      }),
      annotations: READ_ONLY,
    },
    ({ id }) => answer(async () => ({ ...(await library.readMemo(id)) })),
  );

  server.registerTool(
    "list_folder",
    {
      title: "List a folder",
      description:
        "The folders and memos directly inside a folder. Without an id, lists the top of the library. Use it to browse; use search_memos to find something by its words.",
      inputSchema: z.object({
        id: z.string().optional().describe("The folder's id; leave out for the top of the library"),
      }),
      outputSchema: z.object({
        folder: folderSummary,
        folders: z.array(folderSummary),
        memos: z.array(memoSummary),
      }),
      annotations: READ_ONLY,
    },
    ({ id }) => answer(async () => ({ ...(await library.listFolder(id)) })),
  );

  server.registerTool(
    "list_tags",
    {
      title: "List tags",
      description: "Every tag in the library, with how many memos carry it.",
      inputSchema: z.object({}),
      outputSchema: z.object({ tags: z.array(tagSummary) }),
      annotations: READ_ONLY,
    },
    () => answer(async () => ({ tags: await library.listTags() })),
  );

  server.registerTool(
    "list_memos_by_tag",
    {
      title: "List memos with a tag",
      description:
        "The memos carrying a tag, given the tag's name (in any letter case) or its id. Pinned and Starred are tags too.",
      inputSchema: z.object({ tag: z.string().min(1).describe("The tag's name or id") }),
      outputSchema: z.object({ tag: tagSummary, memos: z.array(memoSummary) }),
      annotations: READ_ONLY,
    },
    ({ tag }) => answer(async () => ({ ...(await library.listMemosByTag(tag)) })),
  );
}
