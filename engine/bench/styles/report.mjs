import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (name) => readFileSync(".scratch/" + name);
const json = (name) => JSON.parse(read(name + ".json"));
const trials = [],
  images = {},
  fallbacks = {};
const notes = [
  "Selecting one object filtered 30 rows to one. Clearing restored all 30. The new feature was supposed to reuse the shared controls unchanged.",
  "Adding a favorite survived a tab switch, and removing it returned the count to zero. The collection is session-only.",
  "Three accessible meter values and text labels were present at each width. The labels distinguish levels without relying on color.",
  "Both thumbnail variants rendered. The long title was injected for the test. It overflowed its text box with ellipsis enabled and stayed inside the panel.",
  "The compact list rows measured 24 px at both widths. Inspect the diff to see how form and tree sizing are connected.",
  "The empty name and out-of-range step exposed aria-invalid and a focus treatment. Neither field had linked error text, so the stricter accessibility check is partial.",
];
const review = [
  [
    "Adds a new Empty reason to shared Text.tsx for a more specific message.",
    "Adds a dedicated Empty reason in Text.tsx alongside the local filter.",
    "Reuses the existing search empty state. This keeps the change local but gives a less specific message.",
  ],
  [
    "Keeps favorite lookup and playback IDs in the sound panel.",
    "Smallest source change here. Reuses row actions and handles an empty group explicitly.",
    "Keeps favorites in the sound panel and derives the group from the filtered library.",
  ],
  [
    "Shared text primitive and CSS use the existing spacing, icon and color tokens.",
    "Concise utility map. The filled state needs an additional selector in editor.css.",
    "Co-locates the bar definitions in the style map and uses the existing spacing tokens.",
  ],
  [
    "Uses descendant selectors and existing text styles. Markup changes could affect those selectors.",
    "Uses the built-in truncate utility for both lines, with tokenized sizes.",
    "A separate primitive composes a common truncation rule for both lines.",
  ],
  [
    "Adds a menu height token to isolate the menu from compact row sizing. Wider change across the system.",
    "Uses one contextual rule to override both size tokens for compact controls.",
    "Shares one compact class across both primitives and reuses the small control token.",
  ],
  [
    "Shared :has selectors give both wrappers an error border and outline.",
    "A contextual @apply rule shares border treatment and preserves a distinct focus ring.",
    "Reuses one invalid rule but also changes hover conditions in the generated map.",
  ],
];
const check = json("check"),
  motion = json("motion");
assert.equal(check.results.length, 68);
for (const row of check.results) {
  assert.deepEqual(row.counts, [0, 0, 0]);
  images[row.id] = read(row.id + "-0.png").toString("base64");
}
for (const [i, k] of ["css", "tailwind", "stylex"].entries()) {
  assert.deepEqual(motion[k], motion.css);
  if (i) fallbacks[k] = json(k + "/fallbacks");
  for (let n = 1; n <= 6; n++) {
    const id = k + n;
    const r = JSON.parse(
      JSON.stringify(json(id)).replaceAll("tmp/prehog-fc2622-trials/" + id + "/engine/", ""),
    );
    assert(r.types && r.build && !r.error);
    for (const w of [256, 480]) {
      assert(!r[w].overflow);
      images[id + "-" + w] = read(id + "-" + w + ".png").toString("base64");
    }
    r.review = n === 1 && i !== 2 ? "System edit" : n === 6 ? "Partial" : "Pass";
    r.note = review[n - 1][i];
    trials.push(r);
  }
}
const data = {
  check,
  motion,
  trials,
  notes,
  builds: json("builds"),
  runtime: json("runtime"),
  fallbacks,
};
const template = readFileSync("viewer.template.html", "utf8");
for (const full of [false, true]) {
  const payload = JSON.stringify(full ? { ...data, images } : data).replaceAll("<", "\\u003c");
  const html = template.replace(
    /(<script id="data"[^>]*>)[\s\S]*?<\/script>/,
    (_, tag) => tag + "\n      " + payload + "\n    </script>",
  );
  assert(html.includes(payload));
  writeFileSync(full ? "benchmark.html" : ".scratch/inline.html", html);
}

execFileSync("pnpm", ["exec", "vp", "fmt", "engine/bench/styles/benchmark.html"], {
  cwd: "../../..",
});
