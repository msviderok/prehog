import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import {
  classRules,
  featureRules,
  layoutRules,
  missingFromCatalogue,
  parity,
  repeatedSelectors,
  styleRules,
} from "./design-rules.mjs";

const read = (file) => readFileSync(join(import.meta.dirname, file), "utf8");
const preset = JSON.parse(read("components.json"));
assert.equal(preset.style, "ui-sdk-mira");
assert.equal(preset.iconLibrary, "lucide");
assert.equal(preset.tailwind.baseColor, "neutral");
assert.equal(preset.menuColor, "default-translucent");
assert.equal(preset.menuAccent, "subtle");
const theme = read("src/styles/theme.css").replace(/\s+/g, "");
assert.equal(
  createHash("sha256").update(theme).digest("hex"),
  "4d9e4d7aeaa896b741ad8bdfebbdfc19b8d1727325389395fd8f8b9142a0b1b3",
  "Theme drift from b5de5C2ni",
);

for (const file of readdirSync(join(import.meta.dirname, "src"), { recursive: true })) {
  if (!/\.(css|tsx?)$/.test(file) || file === "styles/theme.css") continue;
  const source = read(join("src", file));
  assert.doesNotMatch(
    source,
    /#[a-f\d]{3,8}\b|\b(?:oklch|rgba?|hsla?)\(|(?:border-radius|box-shadow|font-family):\s*(?!\s*var\()\S/i,
    file,
  );
  assert.doesNotMatch(
    source,
    /@msviderok\/base-ui-solid|@ui-sdk\/react|(?:\.\.\/)+src\/|game-ui\//,
    file,
  );
}
assert.match(read("src/styles/tokens.css"), /--e-control:\s*28px;/);
const look = ["border-color", "background", "color"];
/** The controls the game copies, and what has to be the same. */
const copies = [
  [".button", ".tool-button", ["gap", "height", "padding", "border", "background", "color"]],
  ['.button[data-size="icon-sm"]', ".tool-button[data-icon]", ["width", "height", "padding"]],
  ['.button[data-variant="primary"]', '.tool-button[data-variant="primary"]', look],
  ['.button[data-variant="warn"]', '.tool-button[data-variant="warn"]', look],
  ['.button[data-variant="ghost"]', '.tool-button[data-variant="ghost"]', look],
  [".seg", ".tool-choice", ["padding", "border", "background"]],
  [".seg .button", ".tool-choice .tool-button", ["height", "padding"]],
  [".sl", ".tool-sl", ["grid-template-columns", "gap", "height"]],
  [".num-box", ".tool-num", ["height", "border", "background"]],
  [".check", ".tool-check", ["gap", "min-height"]],
  [".section-head", ".tool-head", ["gap", "height"]],
  [".secin", ".tool-body", ["gap"]],
];
assert.deepEqual(
  parity(
    read("src/styles/ui.css") + read("src/styles/editor.css"),
    read("../src/components/game-ui/engine-tools.css"),
    copies,
  ),
  [],
);

const files = readdirSync(join(import.meta.dirname, "src"), { recursive: true });
const load = (names) => names.map((name) => [name, read(join("src", name))]);
const scripts = load(files.filter((name) => name.endsWith(".tsx")));
const styles = load(["styles/tokens.css", "styles/ui.css", "styles/editor.css"]);
const primitives = scripts.filter(([name]) => name.startsWith("components/ui/"));
const features = scripts.filter(([name]) => !name.startsWith("components/ui/"));
/** Not a control to choose: `Check` draws the first one, the panel has the second at its edge. */
const hidden = ["Checkbox", "RailHandle"];
/** Hooks for scripts, without a style. */
const hooks = /"(?:place-object|scenery)" has no style/;

const problems = [
  ...features.flatMap(([name, source]) => featureRules(name, source)),
  ...styles.flatMap(([name, source]) => [
    ...styleRules(name, source),
    ...repeatedSelectors(name, source),
  ]),
  ...layoutRules("styles/editor.css", read("src/styles/editor.css")),
  ...classRules(styles, scripts).filter((text) => !hooks.test(text)),
  ...missingFromCatalogue(primitives, read("src/components/Components.tsx"), hidden),
];
assert.equal(problems.length, 0, "See engine/DESIGN.md, Building UI:\n" + problems.join("\n"));
console.log("Prehog Engine · b5de5C2ni verified");
