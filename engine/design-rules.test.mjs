import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classRules,
  declarations,
  featureRules,
  layoutRules,
  missingFromCatalogue,
  parity,
  repeatedSelectors,
  styleRules,
} from "./design-rules.mjs";

test("a feature has no elements and no ui-sdk of its own", () => {
  assert.deepEqual(featureRules("a.tsx", "<Button>\n<TextField />"), []);
  assert.equal(featureRules("a.tsx", "<div>\n<button\n").length, 1);
  assert.match(featureRules("a.tsx", "\n<kbd>")[0], /^a\.tsx:2 .*use Kbd/);
  assert.equal(featureRules("a.tsx", 'import "@ui-sdk/solid/tabs"').length, 1);
  assert.equal(featureRules("a.tsx", '<Action data-size="icon" />').length, 1);
});
test("sizes and colours are tokens", () => {
  assert.deepEqual(styleRules("a.css", ".a { gap: 0 var(--e-space-2); font-size: inherit; }"), []);
  assert.equal(styleRules("a.css", ".a { gap: 6px; font-size: 13px; }").length, 2);
  assert.equal(styleRules("a.css", ".a { color: orange; }").length, 1);
  assert.deepEqual(styleRules("tokens.css", ":host { --halt: orange; }"), []);
  assert.deepEqual(styleRules("a.css", "/* gap: 6px; */"), []);
  assert.equal(styleRules("a.css", ".a { border-top-left-radius: 50%; }").length, 1);
});
test("a selector stands once, but may come back in a media query", () => {
  assert.deepEqual(repeatedSelectors("a.css", ".a {} .b {} @media (x) { .a {} }"), []);
  assert.equal(repeatedSelectors("a.css", ".a {}\n.b {}\n.a {}").length, 1);
  assert.deepEqual(repeatedSelectors("a.css", '@import "b"; .a {} .a, .b {}'), []);
});
test("classes and styles belong together", () => {
  const found = classRules(
    [["a.css", ".used {} .left {}"]],
    [["a.tsx", '<i class="used gone" />']],
  );
  assert.deepEqual(found, ['a.tsx:1 class "gone" has no style', "a.css:1 .left is not used"]);
});
test("every primitive is on the component page", () => {
  const primitives = [["Button.tsx", "export function Button() {}\nexport function icon() {}"]];
  assert.deepEqual(missingFromCatalogue(primitives, "<Button />"), []);
  assert.equal(missingFromCatalogue(primitives, "<Buttons />").length, 1);
  assert.deepEqual(missingFromCatalogue(primitives, "", ["Button"]), []);
});
test("the game's copy has the same numbers", () => {
  const engine =
    '.a { height: 1px; } @media (x) { .a { height: 2px; } } .a[data-b="c"] { gap: 0; }';
  assert.deepEqual(declarations(engine, ".a"), { height: "1px" });
  assert.deepEqual(parity(engine, ".b { height: 1px }", [[".a", ".b", ["height"]]]), []);
  assert.equal(parity(engine, ".b { height: 3px }", [[".a", ".b", ["height"]]]).length, 1);
  assert.deepEqual(declarations(".a[data-b='c'] { gap: 0; }", '.a[data-b="c"]'), { gap: "0" });
});
test("a layout class is the same everywhere, and a component is not reached into", () => {
  assert.deepEqual(layoutRules("a.css", ".pair { gap: 0; }\n.list > .empty { gap: 0; }"), []);
  assert.equal(layoutRules("a.css", '[data-part="notes"] .pair { gap: 0; }').length, 1);
  assert.equal(layoutRules("a.css", ".scenery .tree-row [data-copy-id] { gap: 0; }").length, 1);
});
