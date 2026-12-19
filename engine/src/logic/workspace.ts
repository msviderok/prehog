const workspace = "prehog.engine.workspace.";
export const cameraKey = (scene: string) => "prehog.engine.camera.v1." + scene;
export const railKey = (side: "left" | "right") => "prehog.engine.rail." + side + ".v1";

export function readPreference(name: string) {
  try {
    return JSON.parse(localStorage.getItem(workspace + name) ?? "null");
  } catch {
    return null;
  }
}

export function remember(name: string, value: unknown) {
  try {
    localStorage.setItem(workspace + name, JSON.stringify(value));
  } catch {}
}

export function clearWorkspace() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith(workspace) ||
          key.startsWith(cameraKey("")) ||
          key === "prehog.engine.sections.v1" ||
          key === railKey("left") ||
          key === railKey("right"))
      )
        localStorage.removeItem(key);
    }
  } catch {}
}

export const defaultOverlays = { Obstacles: true, Triggers: true, Floor: true, Perspective: false };
export function readOverlays(scene: string) {
  const saved = readPreference("overlays." + scene);
  const result = { ...defaultOverlays };
  for (const key of Object.keys(result) as (keyof typeof result)[]) {
    if (typeof saved?.[key] === "boolean") result[key] = saved[key];
  }
  return result;
}

export function existingIds(saved: unknown, ids: Set<string>): string[] {
  return Array.isArray(saved) ? [...new Set(saved.filter((id) => ids.has(id)))] : [];
}

export function restoreSelection(
  saved: unknown,
  items: { id: string; kind: string }[],
  eligible: (id: string) => boolean,
) {
  const world = ["floor", "spawn", "perspective", "encounters"];
  const valid = new Set(items.filter((a) => eligible(a.id)).map((a) => a.id));
  const ids = existingIds(saved, valid);
  if (ids.length) {
    const last = ids.at(-1)!;
    const assets = new Set(items.filter((a) => a.kind === "asset").map((a) => a.id));
    return { selection: last, ids: assets.has(last) ? ids.filter((id) => assets.has(id)) : [] };
  }
  return {
    selection: Array.isArray(saved) && world.includes(saved[0]) ? (saved[0] as string) : null,
    ids: [],
  };
}
