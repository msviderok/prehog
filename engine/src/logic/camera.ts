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
export function ticks(start: number, length: number, zoom: number) {
  const power = 10 ** Math.floor(Math.log10(64 / zoom));
  const step = [1, 2, 5, 10].find((n) => n * power * zoom >= 64)! * power;
  const result = [];
  for (let i = 0; i <= Math.ceil(length / (step * zoom)) + 1; i++) {
    const value = (Math.floor(start / step) + i) * step;
    result.push({ value, px: (value - start) * zoom });
  }
  return result;
}
export function edgeVelocity(p: number, size: number) {
  const band = Math.min(44, size / 3);
  if (!band) return 0;
  const speed = (distance: number) => Math.min(1, Math.max(0, 1 - distance / band)) ** 2 * 640;
  return speed(size - p) - speed(p);
}
