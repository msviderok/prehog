import type { Level } from "./level";
import { VIEW_H, type Player } from "./physics";
export function measureScale(rectW: number, rectH: number) {
  // Hidden scenes can report an empty viewport. Keep the last valid camera geometry.
  if (rectW <= 0 || rectH <= 0) return null;
  const S = Math.min(rectH / VIEW_H, rectW / 900);
  return { S, viewW: rectW / S, viewH: rectH / S };
}
export function camTarget(
  P: Player,
  L: Level,
  _S: number,
  viewW: number,
  viewH: number,
  jam: boolean,
) {
  const vh = viewH || VIEW_H;
  let x = P.x - viewW / 2,
    y = P.y - vh * 0.7;
  if (jam) {
    x = L.kit.x + L.kit.w / 2 - viewW / 2;
    y = L.kit.b - vh * 0.62;
  }
  x = L.W <= viewW ? (L.W - viewW) / 2 : Math.max(0, Math.min(L.W - viewW, x));
  y = L.H <= vh ? L.H - vh : Math.max(0, Math.min(L.H - vh, y));
  return { x, y };
}
