export type RailState = { readonly open: boolean; readonly width: number; readonly last: number };
export const railLimits = { min: 256, max: 480, initial: 280 } as const;
export const clampRail = (width: number) =>
  Math.min(railLimits.max, Math.max(railLimits.min, width));
export function dragRail(raw: number) {
  return { width: clampRail(raw), snapping: raw < railLimits.min / 2 };
}
export function releaseRail(state: RailState, raw: number) {
  const { width, snapping } = dragRail(raw);
  return snapping
    ? { open: false, width: state.last, last: state.last }
    : { open: true, width, last: width };
}
export function toggleRail(state: RailState) {
  return { ...releaseRail(state, state.last), open: !state.open };
}
export function resetRail() {
  const width = railLimits.initial;
  return { open: true, width, last: width };
}
export function readRail(stored: string | null): RailState {
  try {
    const s = JSON.parse(stored ?? "null");
    if (typeof s?.open === "boolean" && [s.width, s.last].every((n) => clampRail(n) === n))
      return s;
  } catch {}
  return resetRail();
}
