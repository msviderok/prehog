import { build } from "vite";
import solid from "@solidjs/vite-plugin";

export async function bundle() {
  const result = await build({
    root: import.meta.dirname,
    configFile: false,
    envDir: false,
    base: "/engine/",
    plugins: [solid()],
    build: { write: false, assetsInlineLimit: 0 },
  });
  return new Map(
    result.output.map((entry) => [
      entry.fileName,
      entry.type === "chunk" ? entry.code : entry.source,
    ]),
  );
}

if (import.meta.main) await bundle();
