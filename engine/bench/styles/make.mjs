import { prepare } from "./ports.mjs";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
const base = resolve(".scratch");
for (const kind of ["css", "tailwind", "stylex"]) {
  const root = prepare(kind, base);
  try {
    const { bundle } = await import(root + "/build.mjs");
    const assets = await bundle();
    mkdirSync(root + "/out", { recursive: true });
    for (const [file, body] of assets) writeFileSync(root + "/out/" + file.split("/").pop(), body);
  } catch (e) {
    console.log(e.message.slice(0, 580));
    process.exitCode = 1;
  }
}
