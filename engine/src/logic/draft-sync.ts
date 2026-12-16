import { validMaterial, type Material } from "../../../engine-bridge/index.ts";
export type SyncPhase = "idle" | "waiting" | "syncing" | "error";
export type SyncState = {
  readonly phase: SyncPhase;
  readonly kept: Material;
  readonly synced: Material | null;
  readonly error: string;
};
export const syncDelay = 1500 as const;
export type DraftStatus = "syncing" | "differs" | "live" | "error";

export function sameMaterial(a: Material, b: Material) {
  return a.name === b.name && a.tile === b.tile && a.hue === b.hue && a.opacity === b.opacity;
}
export function initialSync(kept: Material, synced: Material | null): SyncState {
  return { kept, synced, phase: "idle", error: "" };
}
export function keep(s: SyncState, kept: Material): SyncState {
  return { ...s, kept, phase: "waiting", error: "" };
}
export function startSync(s: SyncState): SyncState {
  return { ...s, phase: "syncing" };
}
export function syncDone(s: SyncState, sent: Material): SyncState {
  return { ...s, synced: sent, phase: sameMaterial(s.kept, sent) ? "idle" : "waiting" };
}
export function syncFailed(s: SyncState, error: string): SyncState {
  return { ...s, phase: "error", error };
}
export function draftStatus(s: SyncState, live: Material | null): DraftStatus {
  return s.phase === "error"
    ? "error"
    : s.phase !== "idle"
      ? "syncing"
      : live && sameMaterial(s.kept, live)
        ? "live"
        : "differs";
}
type Entry = { material: Material; pack?: string };
type Revisions = Record<string, Entry>;
function capped(map: Revisions): Revisions {
  return Object.fromEntries(
    Object.entries(map)
      .sort(([a], [b]) => Number(b) - Number(a))
      .slice(0, 50),
  );
}
export function readRevisionMap(stored: string | null): Revisions {
  try {
    const map: Revisions = JSON.parse(stored ?? "null");
    if (
      map &&
      typeof map === "object" &&
      !Array.isArray(map) &&
      Object.entries(map).every(
        ([n, e]) =>
          /^[1-9]\d*$/.test(n) &&
          validMaterial(e?.material) &&
          (e.pack === undefined || typeof e.pack === "string"),
      )
    )
      return capped(map);
  } catch {}
  return {};
}
export function recordRevision(map: Revisions, revision: number, entry: Entry) {
  return capped({ ...map, [revision]: entry });
}
