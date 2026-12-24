export type Side = "left" | "right";
export type RailState = { readonly open: boolean; readonly width: number; readonly last: number };
export const railLimits = {
  left: { min: 200, max: 480, initial: 240 },
  right: { min: 256, max: 480, initial: 280 },
} as const;
export function clampRail(side: Side, width: number) {
  const { min, max } = railLimits[side];
  return Math.min(max, Math.max(min, width));
}
export function dragRail(side: Side, raw: number) {
  return { width: clampRail(side, raw), snapping: raw < railLimits[side].min / 2 };
}
export function releaseRail(side: Side, state: RailState, raw: number) {
  const { width, snapping } = dragRail(side, raw);
  return snapping
    ? { open: false, width: state.last, last: state.last }
    : { open: true, width, last: width };
}
export function toggleRail(side: Side, state: RailState) {
  return { ...releaseRail(side, state, state.last), open: !state.open };
}
export function resetRail(side: Side) {
  const width = railLimits[side].initial;
  return { open: true, width, last: width };
}
export function readRail(side: Side, stored: string | null): RailState {
  try {
    const s = JSON.parse(stored ?? "null");
    if (typeof s?.open === "boolean" && [s.width, s.last].every((n) => clampRail(side, n) === n))
      return s;
  } catch {}
  return resetRail(side);
}
