import type { AssetElement, EncounterElement } from "../../../engine-bridge/layout-types";

type Element = AssetElement | EncounterElement;
const groups = [
  ["moved", ["x", "y"]],
  ["resized", ["scale", "width", "height", "stretchY"]],
  ["turned", ["rotate", "skew", "flipX"]],
  ["look", ["opacity", "brightness", "blur", "hue", "sepia", "shadow", "float"]],
  ["depth", ["plane", "depthY"]],
  ["renamed", ["name"]],
  ["code", ["encounter", "behaviour"]],
  ["hidden or shown", ["disabled"]],
  ["picture", ["asset", "routeId", "upload", "repeat", "tile", "sizing"]],
] as const;

/** "moved, look". A collision box or trigger only counts when it changed on its own. */
export function describeChange(before: Element, after: Element) {
  const a = before as unknown as Record<string, unknown>;
  const b = after as unknown as Record<string, unknown>;
  const differs = (key: string) => JSON.stringify(a[key]) !== JSON.stringify(b[key]);
  const words = groups.filter(([, keys]) => keys.some(differs)).map(([word]) => word as string);
  if (!words.includes("moved") && !words.includes("resized")) {
    if (differs("obstacle")) words.push("collision");
    if (differs("trigger")) words.push("trigger");
  }
  return words.join(", ") || "changed";
}
