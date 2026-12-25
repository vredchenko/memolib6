/// <reference types="bun" />

import { describe, expect, it } from "bun:test";
import { NEUTRAL_TAG_COLOR, normalizeTagColor } from "@/shared";
import {
  pickHueMaxDistance,
  pickHueRandomGap,
  pickNewTagColor,
  tagColorFromHue,
} from "../tag-color";

describe("normalizeTagColor", () => {
  it("passes valid struct values through unchanged", () => {
    const c = { l: 0.94, c: 0.04, h: 123 };
    expect(normalizeTagColor(c)).toEqual(c);
  });

  it("falls back to neutral for any non-struct input", () => {
    expect(normalizeTagColor(undefined)).toEqual(NEUTRAL_TAG_COLOR);
    expect(normalizeTagColor(null)).toEqual(NEUTRAL_TAG_COLOR);
    expect(normalizeTagColor("amber")).toEqual(NEUTRAL_TAG_COLOR);
    expect(normalizeTagColor({ l: 0.94 })).toEqual(NEUTRAL_TAG_COLOR);
  });
});

describe("pickHueMaxDistance", () => {
  it("returns a starting hue when no tags exist", () => {
    const h = pickHueMaxDistance([]);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(360);
  });

  it("picks the antipode when one tag exists", () => {
    expect(pickHueMaxDistance([0])).toBe(180);
    expect(pickHueMaxDistance([100])).toBe(280);
  });

  it("picks the midpoint of the largest gap with two tags", () => {
    // gaps: 0→90 (size 90), 90→360 (size 270, wraps) → midpoint at 90+135=225
    expect(pickHueMaxDistance([0, 90])).toBe(225);
  });

  it("returns a result that's furthest from every existing hue", () => {
    const hues = [0, 60, 130];
    const picked = pickHueMaxDistance(hues);
    const minDistance = Math.min(
      ...hues.map((h) => {
        const d = Math.abs(picked - h);
        return Math.min(d, 360 - d);
      }),
    );
    // Largest gap is 130→360 (size 230); midpoint at 245; min distance from
    // any existing hue should be 115.
    expect(picked).toBe(245);
    expect(minDistance).toBe(115);
  });
});

describe("pickHueRandomGap", () => {
  it("never collides with an existing hue when one tag exists", () => {
    // rng=0 puts us at the start of the gap, rng=1 just before its end —
    // either way we should never land on the existing hue itself.
    const h1 = pickHueRandomGap([42], () => 0.5);
    expect(h1).not.toBe(42);
  });

  it("returns a value inside the largest gap", () => {
    // gaps for [10, 200, 260]: 10→200 (size 190), 200→260 (60), 260→370 (110).
    // largest is 10→200; rng=0.5 → 10 + 0.5*190 = 105.
    expect(pickHueRandomGap([10, 200, 260], () => 0.5)).toBe(105);
  });
});

describe("pickNewTagColor", () => {
  it("ignores system tags when computing existing hues", () => {
    const tags = [
      { color: tagColorFromHue(50), system: true },
      { color: tagColorFromHue(200), system: false },
    ];
    // Only 200 counts → expect ~20 (antipode of 200, mod 360).
    expect(pickNewTagColor(tags, "max-distance").h).toBe(20);
  });

  it("ignores neutral (c=0) tags when computing existing hues", () => {
    const tags = [
      { color: NEUTRAL_TAG_COLOR, system: false },
      { color: tagColorFromHue(90), system: false },
    ];
    expect(pickNewTagColor(tags, "max-distance").h).toBe(270);
  });

  it("returns the configured fixed L/C", () => {
    const c = pickNewTagColor([], "max-distance");
    expect(c.l).toBe(0.94);
    expect(c.c).toBe(0.04);
  });
});
