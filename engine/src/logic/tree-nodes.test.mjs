import test from "node:test";
import assert from "node:assert/strict";
import { createKeeper, filterTree, inPack, packTree } from "./tree-nodes.ts";

const files = ["b/wall_02.png", "b/wall_01.png", "a/x.png", "top.png"].map((file) => ({ file }));
const tree = packTree("1-2", files, ({ file }) => ({ file }), { file: "" });

test("packTree puts folders first and drops what the names share", () => {
  assert.deepEqual(
    tree.map(({ value }) => value),
    ["itch/1-2/a", "itch/1-2/b", "itch/1-2/top.png"],
  );
  assert.deepEqual(
    tree[1].children.map(({ label }) => label),
    ["wall_01.png", "wall_02.png"],
  );
});
test("inPack reads a pack, a folder and a file", () => {
  assert.deepEqual(inPack("itch:1-2"), { pack: "1-2", path: "" });
  assert.deepEqual(inPack("itch/1-2/b/wall_01.png"), { pack: "1-2", path: "b/wall_01.png" });
  assert.equal(inPack("feed:https://a.itch.io/b"), null);
});
test("filterTree keeps the way to a match, and all of a folder that matches", () => {
  const found = (query) => filterTree(tree, query, ({ label }) => label);
  assert.deepEqual(
    found("wall_02").map(({ label, children }) => [label, children.length]),
    [["b", 1]],
  );
  assert.equal(found("nothing").length, 0);
  assert.equal(found("").length, 3);
});
test("the keeper hands out the same node until it changes", () => {
  const keep = createKeeper();
  const make = (label) => [
    { value: "g", label: "Group", children: [{ value: "a", label, data: { id: 1 } }] },
    { value: "h", label: "Other", children: [] },
  ];
  const [group, other] = keep(make("A"));
  assert.deepEqual(
    keep(make("A")).map((node, i) => node === [group, other][i]),
    [true, true],
  );
  const next = keep(make("B"));
  assert.equal(next[0] === group, false);
  assert.equal(next[1] === other, true);
});
