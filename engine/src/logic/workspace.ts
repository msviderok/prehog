const workspace = "prehog.engine.workspace.";
export const cameraKey = "prehog.engine.camera.v2";
export const railKey = "prehog.engine.rail.right.v1";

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

/** How far each part of a panel is scrolled. */
export function createScrolls() {
  const saved: unknown = readPreference("scroll");
  const tops = new Map<string, number>(
    saved && typeof saved === "object"
      ? Object.entries(saved).filter(([, top]) => typeof top === "number")
      : [],
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    read: (part: string) => tops.get(part) ?? 0,
    write(part: string, top: number) {
      tops.set(part, top);
      clearTimeout(timer);
      timer = setTimeout(() => remember("scroll", Object.fromEntries(tops)), 200);
    },
    /** Another object starts at the top. */
    forget(panel: string) {
      for (const part of tops.keys()) if (part.startsWith(panel + "/")) tops.delete(part);
    },
  };
}
export type Scrolls = ReturnType<typeof createScrolls>;

/** The part of each panel that was open last. */
export function readTabs(): Record<string, string> {
  const saved: unknown = readPreference("tabs");
  if (!saved || typeof saved !== "object") return {};
  return Object.fromEntries(Object.entries(saved).filter(([, id]) => typeof id === "string"));
}

export function clearWorkspace() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith(workspace) ||
          [cameraKey, railKey, "prehog.engine.sections.v1", "prehog.engine.view.v1"].includes(key))
      )
        localStorage.removeItem(key);
    }
  } catch {}
}

export const defaultOverlays = { Obstacles: true, Triggers: true, Floor: true, Perspective: false };
export function readOverlays() {
  const saved = readPreference("overlays");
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
