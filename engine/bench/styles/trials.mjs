import {
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  symlinkSync,
  existsSync,
  rmSync,
} from "node:fs";
import { resolve } from "node:path";
const base = resolve(process.argv[2]);
for (const kind of ["css", "stylex", "tailwind"])
  for (let i = 1; i <= 6; i++) {
    const dir = base + "/" + kind + i;
    if (existsSync(dir)) throw Error("Refusing to overwrite " + dir);
    mkdirSync(dir, { recursive: true });
    cpSync(".scratch/" + kind, dir + "/engine", {
      recursive: true,
      filter: (path) => !["out", "node_modules", "compiled.css"].includes(path.split("/").pop()),
    });
    for (const name of ["engine-bridge", "tsconfig.json", "node_modules", "engine/node_modules"])
      symlinkSync(resolve("../../..", name), dir + "/" + name);
    const design = dir + "/engine/DESIGN.md";
    if (kind !== "css") {
      rmSync(dir + "/engine/src/styles/ui.css");
      const guide =
        kind === "tailwind"
          ? "Author Tailwind utility strings in the classes map in src/styles/classes.js. Use @apply in src/styles/editor.css for state or contextual styles."
          : "Author StyleX rules with sx.create in src/styles/classes.js. Add sx.attrs entries to the classes map. Only keep CSS for selectors without a class attachment point.";
      writeFileSync(
        design,
        "This build uses " +
          kind +
          ". " +
          guide +
          ' Apply using benchClasses("name") like the existing components. Keep tokens in tokens.css. The legacy CSS-only verification script does not apply to this build.\n\n' +
          readFileSync(design, "utf8").replaceAll("ui.css", "classes.js"),
      );
    }
  }
