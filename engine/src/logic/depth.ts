export type Layer = { id: string; depth: number };

/** The least that keeps two objects apart, in percent of the scene. */
const gap = 0.01;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** What is equally deep keeps the order of the scene, as on the canvas. */
export const backToFront = <T extends Layer>(layers: readonly T[]): T[] =>
  [...layers].sort((a, b) => a.depth - b.depth);

/**
 * Puts one object at a place in the order, counted from the back without it. Says which depths change: only its own,
 * unless there is no room between its neighbours.
 */
export function place(layers: readonly Layer[], id: string, index: number): Layer[] {
  const sorted = backToFront(layers);
  const from = sorted.findIndex((layer) => layer.id === id);
  if (from < 0) return [];
  const others = sorted.filter((layer) => layer.id !== id);
  const to = Math.max(0, Math.min(others.length, index));
  if (to === from) return [];
  const behind = others[to - 1]?.depth;
  const front = others[to]?.depth;
  const depth = clamp(
    behind === undefined ? front! - 1 : front === undefined ? behind + 1 : (behind + front) / 2,
  );
  if ((behind === undefined || depth > behind) && (front === undefined || depth < front))
    return [{ id, depth }];
  const next = [...others.slice(0, to), { id, depth }, ...others.slice(to)].map((layer) => ({
    ...layer,
  }));
  for (let i = to, least = behind ?? -gap; i < next.length; i++) {
    if (next[i]!.depth > least) break;
    least = next[i]!.depth = least + gap;
  }
  for (let i = next.length - 1, most = 100; i >= 0; i--) {
    if (next[i]!.depth > most) next[i]!.depth = most;
    most = Math.min(most, next[i]!.depth) - gap;
  }
  for (let i = 0, least = 0; i < next.length; i++) {
    if (next[i]!.depth < least) next[i]!.depth = least;
    least = next[i]!.depth + gap;
  }
  const before = new Map(sorted.map((layer) => [layer.id, layer.depth]));
  return next.filter((layer) => layer.id === id || before.get(layer.id) !== layer.depth);
}

/** One place back (-1) or forward (1). */
export function step(layers: readonly Layer[], id: string, by: -1 | 1): Layer[] {
  const at = backToFront(layers).findIndex((layer) => layer.id === id);
  return at < 0 ? [] : place(layers, id, at + by);
}
