import type { LayoutBackend } from "../../../engine-bridge/layout.ts";
import type {
  Layout,
  LayoutKey,
  Perspective,
  Snapshot,
} from "../../../engine-bridge/layout-types.ts";

type Row = Awaited<ReturnType<LayoutBackend["history"]>>[number];
export type Filter = "All" | "Scene" | "Global";
export const scope = (key: LayoutKey) => (key === "perspective" ? "Global" : "Scene");

export function timeline(scene: Layout["scene"], local: Row[], global: Row[], filter: Filter) {
  return [
    ...local.map((row) => ({ ...row, key: scene })),
    ...global.map((row) => ({ ...row, key: "perspective" as const })),
  ]
    .filter((row) => filter === "All" || scope(row.key) === filter)
    .sort((a, b) => b.date - a.date);
}

// Legacy Perspective Y coordinates never override the selected floor edges.
export function comparison(layout: Layout, perspective: Perspective, snapshot: Snapshot) {
  return "scene" in snapshot
    ? { layout: snapshot, perspective }
    : {
        layout,
        perspective: { far: { scale: snapshot.far.scale }, near: { scale: snapshot.near.scale } },
      };
}
