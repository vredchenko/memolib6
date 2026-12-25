import type { TagColor } from "@/shared";

export type EntityKind = "dir" | "memo" | "tag" | "asset" | "rel";

export type RelType = "contains" | "tagged_as" | "attached";

export type { TagColor };

interface Base {
  id: string;
  system: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface Dir extends Base {
  kind: "dir";
  title: string;
  parent: string | null;
  order: number;
}

export interface Memo extends Base {
  kind: "memo";
  title: string;
  body: string;
  pinned: boolean;
  parent: string;
}

export interface Tag extends Base {
  kind: "tag";
  name: string;
  color: TagColor;
  description: string;
}

export interface Asset extends Base {
  kind: "asset";
  name: string;
  ext: string;
  size: number;
  mime?: string;
  parent: string;
}

export interface Rel extends Base {
  kind: "rel";
  type: RelType;
  from: string;
  to: string;
}

export type Entity = Dir | Memo | Tag | Asset | Rel;

export type MemolibCode =
  | "validation_failed"
  | "not_found"
  | "id_conflict"
  | "system_entity_immutable"
  | "cascade_blocked"
  | "cycle_detected"
  | "internal_error";

export interface ApiError {
  code: MemolibCode;
  message: string;
  details?: Record<string, unknown>;
}

export class MemolibApiError extends Error implements ApiError {
  code: ApiError["code"];
  details?: Record<string, unknown>;
  constructor(code: ApiError["code"], message: string, details?: Record<string, unknown>) {
    super(message);
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}
