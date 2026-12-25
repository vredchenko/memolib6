// Every call the app makes to the database. Single-row reads and writes go
// through the REST interface; anything that touches several rows is a
// database function (see supabase/migrations).

import type { SystemIds, TagColor } from "@/shared";
import type { Database } from "./database.types";
import { removeAssetFiles } from "./storage";
import { supabase } from "./supabase";
import type { RelType } from "./types";
import {
  type AssetRow,
  assetToWire,
  type DirRow,
  dirToWire,
  type MemoRow,
  memoToWire,
  must,
  type RelRow,
  relToWire,
  type TagRow,
  tagToWire,
  toApiError,
  type WireAsset,
  type WireContent,
  type WireDir,
  type WireMemo,
  type WireRel,
  type WireTag,
} from "./wire";

interface HydratePayload {
  system: SystemIds;
  dirs: DirRow[];
  memos: Omit<MemoRow, "body">[];
  tags: TagRow[];
  assets: AssetRow[];
  rels: RelRow[];
}

type RelInsert = Database["public"]["Tables"]["rels"]["Insert"];

export const remote = {
  async hydrate(): Promise<WireContent> {
    const data = must(await supabase.rpc("hydrate")) as unknown as HydratePayload;
    return {
      system: data.system,
      dirs: data.dirs.map(dirToWire),
      memos: data.memos.map(memoToWire),
      tags: data.tags.map(tagToWire),
      assets: data.assets.map(assetToWire),
      rels: data.rels.map(relToWire),
    };
  },

  dirs: {
    async create(input: { title: string; order: number; parent?: string }): Promise<WireDir> {
      const row = must(
        await supabase.rpc("create_dir", {
          title: input.title,
          sort_order: input.order,
          ...(input.parent !== undefined ? { parent: input.parent } : {}),
        }),
      );
      return dirToWire(row);
    },
    async patch(id: string, patch: { title?: string; order?: number }): Promise<WireDir> {
      const row = must(
        await supabase
          .from("dirs")
          .update({
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            ...(patch.order !== undefined ? { sort_order: patch.order } : {}),
          })
          .eq("id", id)
          .select()
          .single(),
      );
      return dirToWire(row);
    },
  },

  memos: {
    async get(id: string): Promise<WireMemo> {
      return memoToWire(must(await supabase.from("memos").select().eq("id", id).single()));
    },
    async create(input: { title: string; parent: string; body?: string }): Promise<WireMemo> {
      const row = must(
        await supabase.rpc("create_memo", {
          title: input.title,
          parent: input.parent,
          ...(input.body !== undefined ? { body: input.body } : {}),
        }),
      );
      return memoToWire(row);
    },
    async patch(id: string, patch: { title?: string; body?: string }): Promise<WireMemo> {
      return memoToWire(
        must(await supabase.from("memos").update(patch).eq("id", id).select().single()),
      );
    },
  },

  tags: {
    async create(input: {
      name: string;
      color?: TagColor;
      description?: string;
    }): Promise<WireTag> {
      return tagToWire(
        must(
          await supabase
            .from("tags")
            .insert({
              name: input.name,
              ...(input.color !== undefined ? { color: { ...input.color } } : {}),
              ...(input.description !== undefined ? { description: input.description } : {}),
            })
            .select()
            .single(),
        ),
      );
    },
    async patch(
      id: string,
      patch: { name?: string; color?: TagColor; description?: string },
    ): Promise<WireTag> {
      return tagToWire(
        must(
          await supabase
            .from("tags")
            .update({
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.color !== undefined ? { color: { ...patch.color } } : {}),
              ...(patch.description !== undefined ? { description: patch.description } : {}),
            })
            .eq("id", id)
            .select()
            .single(),
        ),
      );
    },
  },

  assets: {
    /** Registers an already-uploaded file; see `create_asset()` in the database. */
    async create(input: {
      id: string;
      name: string;
      parent: string;
      memo?: string;
    }): Promise<WireAsset> {
      return assetToWire(must(await supabase.rpc("create_asset", input)));
    },
    async patch(id: string, patch: { name?: string }): Promise<WireAsset> {
      return assetToWire(
        must(await supabase.from("assets").update(patch).eq("id", id).select().single()),
      );
    },
  },

  rels: {
    async create(input: { type: RelType; from: string; to: string }): Promise<WireRel> {
      // from_kind and to_kind are filled in by a database trigger, so they are
      // left out here although the generated Insert type lists them as required.
      const insert = {
        type: input.type,
        from_id: input.from,
        to_id: input.to,
      } as unknown as RelInsert;
      return relToWire(must(await supabase.from("rels").insert(insert).select().single()));
    },
    /** The rels pointing out of an entity, with their real ids. */
    async from(id: string): Promise<WireRel[]> {
      return must(await supabase.from("rels").select().eq("from_id", id)).map(relToWire);
    },
    async delete(id: string): Promise<void> {
      const { error } = await supabase.from("rels").delete().eq("id", id);
      if (error) throw toApiError(error);
    },
  },

  /** Moves a folder, memo or asset into another folder. */
  async move(id: string, newParent: string): Promise<void> {
    must(await supabase.rpc("move_entity", { id, new_parent: newParent }));
  },

  /** Moves an item to the Trash; returns every id that went with it. */
  async trash(id: string): Promise<string[]> {
    return must(await supabase.rpc("trash", { id }));
  },

  /**
   * Deletes an item for good; returns every id that was deleted. The stored
   * files of any assets among them are removed afterwards. Storage does not
   * allow deleting files from SQL, so this cannot be part of the transaction:
   * if the second step fails the rows are gone and the files are orphaned.
   */
  async deletePermanently(id: string): Promise<string[]> {
    const ids = must(await supabase.rpc("delete_permanently", { id }));
    await removeAssetFiles(ids);
    return ids;
  },

  /**
   * Deletes the signed-in account and everything it owns. The stored files
   * go first: once the account is gone nothing is allowed to remove them.
   */
  async deleteAccount(): Promise<void> {
    const assets = must(await supabase.from("assets").select("id"));
    await removeAssetFiles(assets.map((a) => a.id));
    const { error } = await supabase.rpc("delete_account");
    if (error) throw toApiError(error);
  },

  /**
   * Removes stored files that no asset row points at, left behind when the
   * file-removal step of a permanent delete failed. Best effort.
   */
  /**
   * Full-text search over memo titles and bodies, best match first. Each hit
   * carries an excerpt of the body with the matched words marked.
   */
  async searchMemos(q: string): Promise<{ id: string; rank: number; snippet: string }[]> {
    return must(await supabase.rpc("search_memos", { q }));
  },

  async sweepOrphanFiles(): Promise<number> {
    const names = must(await supabase.rpc("orphaned_asset_files"));
    await removeAssetFiles(names);
    return names.length;
  },

  async emptyTrash(): Promise<string[]> {
    const ids = must(await supabase.rpc("empty_trash"));
    await removeAssetFiles(ids);
    return ids;
  },
};
