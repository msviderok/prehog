import { build } from "vite";
import solid from "@solidjs/vite-plugin";
const out = "/Users/msv/codeforfun/prehog/.scratch/engine-redesign/spike/dist";
await build({ root: new URL("..", import.meta.url).pathname, configFile: false, envDir: false, plugins: [solid()],
  build: { outDir: out, emptyOutDir: true, assetsInlineLimit: 0, lib: { entry: new URL("./main.tsx", import.meta.url).pathname, formats: ["es"], fileName: "spike" } } })
