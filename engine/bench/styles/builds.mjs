import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { launch } from "../../../scripts/game.mjs";
import { editor } from "./browser.mjs";

import assert from "node:assert/strict";
const kinds = ["css", "tailwind", "stylex"],
  results = [];
const b = await launch();
try {
  for (let i = 0; i < 3; i++)
    for (const kind of [...kinds.slice(i), ...kinds.slice(0, i)]) {
      const root = "./.scratch/" + kind;
      const start = performance.now();
      execFileSync(process.execPath, ["build.mjs"], { cwd: root });
      const clean = performance.now() - start;
      const { bundle } = await import(root + "/build.mjs");
      const data = await bundle();
      const size = (fn) =>
        [...data.values()].reduce((sum, file) => sum + fn(Buffer.from(file)).length, 0);
      const sizes = { raw: size((x) => x), gzip: size(gzipSync), brotli: size(brotliCompressSync) };
      const page = await editor(b, data, true, 480);
      const file = root + "/src/styles/tokens.css";
      const old = readFileSync(file, "utf8");
      try {
        const begin = performance.now();
        writeFileSync(file, old.replace("--e-space-6: 6px", "--e-space-6: 9px"));
        const edited = await bundle();
        data.set("assets/editor.js", edited.get("assets/editor.js"));
        const gap = await page.evaluate(async () => {
          window.release();
          await window.setup();
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          return getComputedStyle(
            document.querySelector("main").shadowRoot.querySelector(".button"),
          ).gap;
        });
        assert.equal(gap, "9px");
        results.push({ kind, i, clean, edit: performance.now() - begin, ...sizes });
      } finally {
        writeFileSync(file, old);
        await page.close();
      }
    }
} finally {
  writeFileSync(".scratch/builds.json", JSON.stringify(results, null, 2));
  await b.close();
}
