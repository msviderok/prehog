import { build } from "vite";
import solid from "@solidjs/vite-plugin";

export async function bundle() {
  const result = await build({
    root: import.meta.dirname,
    configFile: false,
    envDir: false,
    base: "/engine/",
    resolve: { alias: { "solid-js/web": "@solidjs/web" } },
    plugins: [solid()],
    // The engine stops the game by stopping the page's clock. Its own code goes on, see `src/lib/freeze.ts`.
    define: Object.fromEntries(
      Object.entries({
        requestAnimationFrame: "request",
        cancelAnimationFrame: "cancel",
        "performance.now": "now",
      }).flatMap(([from, to]) => ["", "window."].map((on) => [on + from, "prehogClock." + to])),
    ),
    build: {
      rollupOptions: { output: { chunkFileNames: "assets/[name]-[hash].js" } },
      lib: { entry: "src/main.tsx", formats: ["es"], fileName: () => "assets/editor.js" },
      write: false,
      assetsInlineLimit: 0,
    },
  });
  return new Map(
    [result]
      .flat()
      .flatMap((r) => r.output)
      .map((entry) => [entry.fileName, entry.type === "chunk" ? entry.code : entry.source]),
  );
}

if (import.meta.main) await bundle();
