import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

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
  if (!file.startsWith("components/ui/")) {
    assert.doesNotMatch(source, /@ui-sdk\/solid|<(button|select|input)\b/, file);
  }
}
assert.match(read("src/styles/editor.css"), /\.button\s*\{[^}]*\bheight:\s*28px;/);
console.log("Prehog Engine · b5de5C2ni verified");
