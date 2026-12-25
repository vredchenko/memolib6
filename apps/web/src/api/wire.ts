// The "wire" shapes are what the rest of the data layer works in: camelCase,
// timestamps as epoch milliseconds, optional fields omitted when absent.
// This module converts database rows into them, and database errors into
// MemolibApiError.

import type { PostgrestError } from "@supabase/supabase-js";
import type { SystemIds, TagColor } from "@/shared";
import { normalizeTagColor } from "@/shared";
import type { Database } from "./database.types";
import { MemolibApiError, type MemolibCode, type RelType } from "./types";

type Tables = Database["public"]["Tables"];
export type DirRow = Tables["dirs"]["Row"];
export type MemoRow = Tables["memos"]["Row"];
export type TagRow = Tables["tags"]["Row"];
export type AssetRow = Tables["assets"]["Row"];
export type RelRow = Tables["rels"]["Row"];

interface WireBase {
  id: string;
  system: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}
export interface WireDir extends WireBase {
  title: string;
  order: number;
}
export interface WireMemo extends WireBase {
  title: string;
  body: string;
}
export interface WireTag extends WireBase {
  name: string;
  color: TagColor;
  description: string;
}
export interface WireAsset extends WireBase {
  name: string;
  ext: string;
  size: number;
  mime?: string;
}
export interface WireRel extends WireBase {
  type: RelType;
  from: string;
  to: string;
}
export interface WireContent {
  system: SystemIds;
  dirs: WireDir[];
  memos: WireMemo[];
  tags: WireTag[];
  assets: WireAsset[];
  rels: WireRel[];
}

const ms = (iso: string): number => Date.parse(iso);

function base(row: {
  id: string;
  system: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}): WireBase {
  const b: WireBase = {
    id: row.id,
    system: row.system,
    createdAt: ms(row.created_at),
    updatedAt: ms(row.updated_at),
  };
  if (row.deleted_at) b.deletedAt = ms(row.deleted_at);
  return b;
}

export const dirToWire = (r: DirRow): WireDir => ({
  ...base(r),
  title: r.title,
  order: r.sort_order,
});

/** Hydrate leaves bodies out, so `body` may be missing from the row. */
export const memoToWire = (r: Omit<MemoRow, "body"> & { body?: string }): WireMemo => ({
  ...base(r),
  title: r.title,
  body: r.body ?? "",
});

export const tagToWire = (r: TagRow): WireTag => ({
  ...base(r),
  name: r.name,
  color: normalizeTagColor(r.color),
  description: r.description,
});

export const assetToWire = (r: AssetRow): WireAsset => ({
  ...base(r),
  name: r.name,
  ext: r.ext,
  size: r.size,
  ...(r.mime !== null ? { mime: r.mime } : {}),
});

export const relToWire = (r: RelRow): WireRel => ({
  ...base(r),
  type: r.type,
  from: r.from_id,
  to: r.to_id,
});

// Codes the database puts in an error's `details` (see CONTRIBUTING.md).
const DETAIL_CODES: Record<string, MemolibCode> = {
  not_found: "not_found",
  cascade_blocked: "cascade_blocked",
  cycle_detected: "cycle_detected",
  system_immutable: "system_entity_immutable",
};

// Postgres constraint violations.
const SQLSTATE_CODES: Record<string, MemolibCode> = {
  "23505": "id_conflict", // unique
  "23503": "validation_failed", // foreign key
  "23514": "validation_failed", // check
  "23502": "validation_failed", // not null
  PGRST116: "not_found", // .single() matched no row
};

export function toApiError(error: PostgrestError): MemolibApiError {
  const code: MemolibCode =
    (error.code === "P0001" && error.details ? DETAIL_CODES[error.details] : undefined) ??
    SQLSTATE_CODES[error.code] ??
    "internal_error";
  const details: Record<string, unknown> = { sqlstate: error.code };
  if (code === "cascade_blocked" && error.hint) details.blockers = error.hint.split(",");
  return new MemolibApiError(code, error.message, details);
}

/** Unwraps a supabase-js result, throwing MemolibApiError on failure. */
export function must<T>(result: { data: T; error: PostgrestError | null }): NonNullable<T> {
  if (result.error) throw toApiError(result.error);
  if (result.data === null || result.data === undefined) {
    throw new MemolibApiError("internal_error", "empty response");
  }
  return result.data;
}
