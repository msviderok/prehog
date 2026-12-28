import { build } from "vite";
import solid from "vite-plugin-solid";
import { writeFileSync } from "node:fs";
const result = await build({
  configFile: false,
  resolve: {
    alias: [
      {
        find: /^solid-js\/web$/,
        replacement: new URL("../../../node_modules/solid-js/web/dist/web.js", import.meta.url)
          .pathname,
      },
      {
        find: /^solid-js$/,
        replacement: new URL("../../../node_modules/solid-js/dist/solid.js", import.meta.url)
          .pathname,
      },
    ],
  },
  plugins: [solid()],
  build: { write: false, lib: { entry: "slots.jsx", formats: ["es"] } },
});
for (const entry of [result].flat().flatMap((r) => r.output))
  writeFileSync(
    ".scratch/slots." + (entry.type === "chunk" ? "js" : "css"),
    entry.code ?? entry.source,
  );
