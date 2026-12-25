import {
  CHIP_FG_C as TAG_FG_C,
  CHIP_FG_L as TAG_FG_L,
  chipBg as tagBg,
  chipColorVars as tagColorVars,
  chipFg as tagFg,
  chipIcon as tagIcon,
} from "@memolib6/ui";
import { TAG_BG_C, TAG_BG_L, type TagColor, tagColorFromHue } from "@/shared";

export type { TagColor };
// How a tag is drawn belongs to the UI library's Chip; these are its helpers
// under the names the app uses for tags.
export { tagBg, tagColorFromHue, tagColorVars, tagFg, tagIcon };

interface Gap {
  start: number;
  size: number;
}

function largestHueGap(hues: number[]): Gap {
  if (hues.length === 0) return { start: 0, size: 360 };
  const sorted = [...hues].sort((a, b) => a - b);
  let best: Gap = { start: sorted[0] ?? 0, size: 0 };
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i] as number;
    const next = i === sorted.length - 1 ? (sorted[0] as number) + 360 : (sorted[i + 1] as number);
    const size = next - cur;
    if (size > best.size) best = { start: cur, size };
  }
  return best;
}

/** Deterministic hue allocation — midpoint of the largest gap on the wheel. */
export function pickHueMaxDistance(hues: number[]): number {
  if (hues.length === 0) return 220;
  const gap = largestHueGap(hues);
  return (((gap.start + gap.size / 2) % 360) + 360) % 360;
}

/** Random hue allocation — uniform inside the largest gap on the wheel. */
export function pickHueRandomGap(hues: number[], rng: () => number = Math.random): number {
  if (hues.length === 0) return Math.floor(rng() * 360);
  const gap = largestHueGap(hues);
  return (((gap.start + rng() * gap.size) % 360) + 360) % 360;
}

/** Auto-assign a new tag colour against the existing user-tag set. */
export function pickNewTagColor(
  existing: { color: TagColor; system: boolean }[],
  strategy: "max-distance" | "random",
): TagColor {
  const userHues = existing.filter((t) => !t.system && t.color.c > 0).map((t) => t.color.h);
  const h = strategy === "random" ? pickHueRandomGap(userHues) : pickHueMaxDistance(userHues);
  return tagColorFromHue(h);
}

/** Build a hue-bar gradient string for the slider track (0 → 360°). */
export function hueBarGradient(steps = 12): string {
  const stops: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const h = (i * 360) / steps;
    stops.push(`oklch(${TAG_BG_L} ${TAG_BG_C * 4} ${h})`);
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

export { TAG_BG_C, TAG_BG_L, TAG_FG_C, TAG_FG_L };
