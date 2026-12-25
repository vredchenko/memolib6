import { describe, expect, test } from "bun:test";
import { snippetParts } from "../snippet";

const S = "\uE000";
const E = "\uE001";

describe("snippetParts", () => {
  test("splits an excerpt into plain and matched runs", () => {
    expect(snippetParts(`plain ${S}flour${E} with ${S}yoghurt${E}, rest`)).toEqual([
      { text: "plain ", hit: false },
      { text: "flour", hit: true },
      { text: " with ", hit: false },
      { text: "yoghurt", hit: true },
      { text: ", rest", hit: false },
    ]);
  });

  test("an excerpt with no match is one plain run", () => {
    expect(snippetParts("nothing marked")).toEqual([{ text: "nothing marked", hit: false }]);
  });

  test("a match at either end leaves no empty runs", () => {
    expect(snippetParts(`${S}first${E} and ${S}last${E}`)).toEqual([
      { text: "first", hit: true },
      { text: " and ", hit: false },
      { text: "last", hit: true },
    ]);
  });

  test("markup in the text stays text", () => {
    expect(snippetParts(`<b>${S}bold${E}</b>`)).toEqual([
      { text: "<b>", hit: false },
      { text: "bold", hit: true },
      { text: "</b>", hit: false },
    ]);
  });
});
