export const defaultDockWidth = 420;
const compactDockWidth = 320;
const expandedDockWidth = 560;

export function maxDockWidth(viewportWidth: number) {
  return Math.floor(viewportWidth * 0.45);
}

export function clampDockWidth(width: number, viewportWidth: number) {
  return Math.min(maxDockWidth(viewportWidth), Math.max(compactDockWidth, Math.round(width)));
}

export function releaseDockWidth(raw: number, viewportWidth: number) {
  if (raw < 200) return 0;
  const max = maxDockWidth(viewportWidth);
  const candidates = [compactDockWidth, defaultDockWidth, expandedDockWidth, max].filter(width => width <= max);
  let distance = 22;
  let width = raw;
  for (const candidate of candidates) {
    const delta = Math.abs(candidate - raw);
    if (delta <= distance) {
      width = candidate;
      distance = delta;
    }
  }
  return clampDockWidth(width, viewportWidth);
}

export function rememberedDockWidth(previous: number, settled: number) {
  return settled > 0 ? settled : previous;
}
