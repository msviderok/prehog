import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./library-filter.ts";
const a = { name: "a", label: "Wood", pack: { id: "x", title: "Oak" } },
  b = { name: "b", label: "Stone" },
  f = (q) =>
    m.filterAssets([a, b], { text: "", show: "all", pack: "all", ...q }, ["b", "a"], ["b", "a"]);
test("filterAssets matches label and pack title case-insensitively", () =>
  assert.deepEqual([f({ text: "WOOD" }), f({ text: "oak" })], [[a], [a]]));
test("favorites and recent views keep their own order", () =>
  assert.deepEqual(
    [f({ show: "favorites" }), f({ show: "recent" })],
    [
      [b, a],
      [b, a],
    ],
  ));
test("pack filter narrows results", () => assert.deepEqual(f({ pack: "x" }), [a]));
test("pushRecent dedupes and caps at 24", () =>
  assert.deepEqual(m.pushRecent(["a", ...Array.from({ length: 27 }, (_, i) => String(i))], "a"), [
    "a",
    ...Array.from({ length: 23 }, (_, i) => String(i)),
  ]));
test("toggleFavorite adds then removes", () =>
  assert.deepEqual([m.toggleFavorite([], "a"), m.toggleFavorite(["a"], "a")], [["a"], []]));
test("matchPacks requires every word and returns [] for blank text", () =>
  assert.deepEqual(
    ["oak", "oak bad", " "].map((x) => m.matchPacks([a.pack], x)),
    [[a.pack], [], []],
  ));
