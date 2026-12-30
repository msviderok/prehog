import test from "node:test";
import assert from "node:assert/strict";
import { imageUse, scenesWith } from "./image-use.ts";

const placed = (packId, originalHash) => ({
  kind: "asset",
  upload: { credit: { packId, originalHash } },
});
const use = imageUse([
  ["main", { elements: [placed("1-2", "a"), placed("1-2", "a"), { kind: "asset" }] }],
  ["pet", { elements: [placed("1-2", "a"), { kind: "obstacle" }] }],
  ["experience", null],
]);
const images = [
  { file: "Art/a.png", sha256: "a" },
  { file: "Art/b.png", sha256: "b" },
  { file: "Art 2/c.png", sha256: "c" },
];

test("an image, its folder and its pack are in use together", () => {
  for (const path of ["Art/a.png", "Art", ""])
    assert.deepEqual(scenesWith(use, "1-2", path, images), ["main", "pet"]);
});
test("what stands next to it is free, and so is the same image of another pack", () => {
  for (const path of ["Art/b.png", "Art 2", "Ar"])
    assert.deepEqual(scenesWith(use, "1-2", path, images), []);
  assert.deepEqual(scenesWith(use, "3-4", "", images), []);
});
