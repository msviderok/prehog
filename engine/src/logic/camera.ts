import type { Point } from "../../../engine-bridge/layout-types";
export type Camera = Point & { zoom: number };
export type Size = { width: number; height: number };
export const clampZoom = (zoom: number) => Math.max(0.1, Math.min(16, zoom));
export function fitCamera(scene: Size, area: Size): Camera {
  return {
    x: scene.width / 2,
    y: scene.height / 2,
    zoom: Math.min(
      16,
      Math.max(1, area.width - 40) / scene.width,
      Math.max(1, area.height - 40) / scene.height,
    ),
  };
}
export function logicalAt(c: Camera, offset: Point): Point {
  return { x: c.x + offset.x / c.zoom, y: c.y + offset.y / c.zoom };
}
export function zoomAt(c: Camera, offset: Point, value: number): Camera {
  const zoom = clampZoom(value);
  const anchor = logicalAt(c, offset);
  return { x: anchor.x - offset.x / zoom, y: anchor.y - offset.y / zoom, zoom };
}
/** From one view to another in one move. `t` goes from 0 to 1. */
export function glideAt(from: Camera, to: Camera, t: number): Camera {
  if (t >= 1) return to;
  const eased = 1 - (1 - Math.max(0, t)) ** 4;
  const between = (a: number, b: number) => a + (b - a) * eased;
  return { x: between(from.x, to.x), y: between(from.y, to.y), zoom: between(from.zoom, to.zoom) };
}
export function edgeVelocity(p: number, size: number) {
  const band = Math.min(44, size / 3);
  if (!band) return 0;
  const speed = (distance: number) => Math.min(1, Math.max(0, 1 - distance / band)) ** 2 * 640;
  return speed(size - p) - speed(p);
}
