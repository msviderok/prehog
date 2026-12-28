import { readFileSync, readdirSync } from "node:fs";
export function assets(kind) {
  const root = ".scratch/" + kind + "/out/";
  return new Map(readdirSync(root).map((name) => ["assets/" + name, readFileSync(root + name)]));
}
