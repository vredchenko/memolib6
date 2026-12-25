// What the server can do with a library, as plain functions over a signed-in
// Supabase client. Nothing here knows about MCP: the tools in `tools.ts` are
// one front end to it, and a command-line client could be another.
//
// Every call goes to the database as the signed-in account, so row-level
// security decides what comes back. There is no logic here that the database
// does not already have: `hydrate()` and `search_memos()` are its functions,
// and a memo's body is a single-row read through the REST interface.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Config } from "./config";
import type { Database } from "./database";
import {
  type AttachmentSummary,
  type FolderListing,
  type MemoSummary,
  type TagSummary,
  type Tree,
  TreeIndex,
} from "./tree";

export type Client = SupabaseClient<Database>;

/** A failure the caller can be told about in so many words. */
export class LibraryError extends Error {
  constructor(
    readonly code: "not_found" | "sign_in_failed" | "database",
    message: string,
  ) {
    super(message);
    this.name = "LibraryError";
  }
}

export interface SearchHit extends MemoSummary {
  /** A short excerpt of the body around the match. */
  excerpt: string;
}

export interface MemoDocument extends MemoSummary {
  body: string;
  createdAt: string;
  attachments: AttachmentSummary[];
}

/** The read operations the tools are built on. */
export interface Library {
  search(query: string, limit: number): Promise<SearchHit[]>;
  readMemo(id: string): Promise<MemoDocument>;
  listFolder(id?: string): Promise<FolderListing>;
  listTags(): Promise<TagSummary[]>;
  listMemosByTag(tag: string): Promise<{ tag: TagSummary; memos: MemoSummary[] }>;
}

/**
 * Signs in as the configured account. The session lives in memory only and
 * is refreshed while the process runs.
 */
export async function signIn(config: Config): Promise<Client> {
  const client = createClient<Database>(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email: config.email,
    password: config.password,
  });
  if (error) {
    throw new LibraryError(
      "sign_in_failed",
      `Could not sign in to ${config.url} as ${config.email}: ${error.message}`,
    );
  }
  return client;
}

// search_memos() marks matched words with these private-use characters, for
// the web app to turn into highlighting. An agent wants the plain text.
const HIGHLIGHT_MARKS = /[\uE000\uE001]/g;

/**
 * A library reached through `connect`, which is called before each
 * operation. Passing a function, not a client, lets the caller sign in
 * lazily and try again after a failed attempt.
 */
export function createLibrary(connect: () => Promise<Client>): Library {
  async function loadTree(client: Client): Promise<TreeIndex> {
    const { data, error } = await client.rpc("hydrate");
    if (error) throw new LibraryError("database", error.message);
    return new TreeIndex(data as unknown as Tree);
  }

  return {
    async search(query, limit) {
      const client = await connect();
      const [found, tree] = await Promise.all([
        client.rpc("search_memos", { q: query, max_results: limit }),
        loadTree(client),
      ]);
      if (found.error) throw new LibraryError("database", found.error.message);
      const hits: SearchHit[] = [];
      for (const row of found.data) {
        const memo = tree.memo(row.id);
        if (memo) hits.push({ ...memo, excerpt: row.snippet.replace(HIGHLIGHT_MARKS, "") });
      }
      return hits;
    },

    async readMemo(id) {
      const client = await connect();
      const [row, tree] = await Promise.all([
        client.from("memos").select("id, body, created_at").eq("id", id).maybeSingle(),
        loadTree(client),
      ]);
      // An id that is not a uuid is a question with the answer "no such memo".
      if (row.error && row.error.code !== "22P02") {
        throw new LibraryError("database", row.error.message);
      }
      const memo = tree.memo(id);
      if (!row.data || !memo)
        throw new LibraryError("not_found", `There is no memo with id ${id}.`);
      return {
        ...memo,
        body: row.data.body,
        createdAt: row.data.created_at,
        attachments: tree.attachmentsOf(id),
      };
    },

    async listFolder(id) {
      const tree = await loadTree(await connect());
      const listing = tree.folder(id ?? tree.topFolderId);
      if (!listing) throw new LibraryError("not_found", `There is no folder with id ${id}.`);
      return listing;
    },

    async listTags() {
      return (await loadTree(await connect())).listTags();
    },

    async listMemosByTag(tag) {
      const found = (await loadTree(await connect())).memosTagged(tag);
      if (!found) throw new LibraryError("not_found", `There is no tag called "${tag}".`);
      return found;
    },
  };
}
