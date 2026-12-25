import { expect, test } from "bun:test";
import { SYSTEM_IDS, setSystemIds } from "../system-entities";

test("system ids are filled in from what the database reports", () => {
  setSystemIds({ root: "r", userspace: "u", tagStarred: "s", tagPinned: "p" });
  expect(SYSTEM_IDS.userspace).toBe("u");
  expect(SYSTEM_IDS.tagPinned).toBe("p");
});

test("a library with a system row missing is refused", () => {
  expect(() => setSystemIds({ root: "r", userspace: "", tagStarred: "s", tagPinned: "p" })).toThrow(
    "userspace",
  );
});
