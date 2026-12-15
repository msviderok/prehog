import assert from "node:assert/strict";
import test from "node:test";
import { editorURL, gameURL } from "./url.ts";

test("the embedded game keeps its scene, repeated search values and fragment", () => {
  const scene = "http://localhost:3000/tour?tag=a&tag=b#intro";
  const editor = editorURL(scene);
  assert.equal(editor.href, "http://localhost:3000/tour?tag=a&tag=b&engine#intro");
  assert.equal(editorURL(editor.href).href, editor.href);
  assert.equal(gameURL(editor.href).href, scene);
});

test("component playground opens and returns on the same game URL", () => {
  const scene = "http://localhost:3000/personal?engine";
  const playground = editorURL(scene, true);
  assert.equal(playground.href, scene + "=components");
  assert.equal(editorURL(playground.href).href, scene);
  assert.equal(gameURL(playground.href).href, "http://localhost:3000/personal");
});
