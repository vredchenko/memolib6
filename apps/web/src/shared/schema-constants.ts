export const REL_TYPES = ["contains", "tagged_as", "attached"] as const;

export type RelType = (typeof REL_TYPES)[number];

/**
 * Free-form tag colour (issue #39). Per-tag stores only oklch hue; lightness
 * and chroma stay fixed across user tags so the palette remains visually
 * coherent. The struct shape leaves room to later widen L/C per tag without a
 * wire-format change.
 */
export interface TagColor {
  /** Lightness 0–1 (background coordinate). */
  l: number;
  /** Chroma 0–~0.4 (background coordinate). */
  c: number;
  /** Hue 0–360 — the per-tag degree of freedom. */
  h: number;
}

/** Fixed background L/C for user-tag chips. */
export const TAG_BG_L = 0.94;
export const TAG_BG_C = 0.04;

/** Neutral (achromatic) default used when no hue is specified. */
export const NEUTRAL_TAG_COLOR: TagColor = { l: TAG_BG_L, c: 0, h: 0 };

export function isTagColorStruct(v: unknown): v is TagColor {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o.l === "number" && typeof o.c === "number" && typeof o.h === "number";
}

/**
 * Defensive coercion for values read from the database or external sources. Returns
 * the struct unchanged if valid, otherwise the neutral default. Used by the
 * hydrate cache loader as a safety net for restored-from-backup or manually-
 * edited docs.
 */
export function normalizeTagColor(v: unknown): TagColor {
  if (isTagColorStruct(v)) return { l: v.l, c: v.c, h: v.h };
  return { ...NEUTRAL_TAG_COLOR };
}

/** Build a fresh user-tag colour with default fixed L/C from a hue. */
export function tagColorFromHue(h: number): TagColor {
  const wrapped = ((h % 360) + 360) % 360;
  return { l: TAG_BG_L, c: TAG_BG_C, h: wrapped };
}
