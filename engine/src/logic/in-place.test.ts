import { expect, test } from "vite-plus/test";
import type { AssetElement } from "../../../engine-bridge/layout-types";
import { describeChange } from "./describe-change";
import { sideFields, sizeInPlace } from "./in-place";

const scene = { width: 1000, height: 500 };
const natural = { width: 200, height: 100 };
const asset = {
  id: "a",
  kind: "asset",
  plane: "floor",
  x: 10,
  y: 10,
  scale: 1,
} as AssetElement;
const box = (a: AssetElement) => {
  const width = (a.width ?? natural.width) * a.scale;
  const height = (a.height ?? natural.height) * a.scale * (a.stretchY ?? 1);
  const top = (a.y * scene.height) / 100 + ((a.height ?? natural.height) * a.scale - height) / 2;
  return { width, height, middle: (a.x * scene.width) / 100 + width / 2, top, foot: top + height };
};

test("a typed side keeps the ratio while the sides are linked", () => {
  expect(sideFields(asset, natural, "width", 100)).toEqual({ scale: 0.5 });
  expect(sideFields({ ...asset, stretchY: 2 }, natural, "height", 100)).toEqual({ scale: 0.5 });
  expect(sideFields({ ...asset, sizing: "stretch" }, natural, "width", 100)).toEqual({
    width: 100,
  });
});

test("floor objects keep their feet and backdrop objects their centre", () => {
  for (const stretchY of [undefined, 1.5]) {
    const before = { ...asset, stretchY };
    const after = { ...before, ...sizeInPlace(before, natural, scene, { scale: 0.5 }) };
    expect(box(after).foot).toBeCloseTo(box(before).foot);
    expect(box(after).middle).toBeCloseTo(box(before).middle);
  }
  const before: AssetElement = { ...asset, plane: "backdrop" };
  const [a, b] = [
    before,
    { ...before, ...sizeInPlace(before, natural, scene, { scale: 0.5 }) },
  ].map(box);
  expect(b!.top + b!.height / 2).toBeCloseTo(a!.top + a!.height / 2);
});

test("changes read as words, and a box that only followed is left out", () => {
  expect(describeChange(asset, { ...asset, x: 12, brightness: 1.1 })).toBe("moved, look");
  const obstacle = {
    box: "drawn",
    rect: { x1: 0, x2: 1, y1: 0, y2: 1 },
  } as AssetElement["obstacle"];
  expect(describeChange(asset, { ...asset, obstacle })).toBe("collision");
  expect(describeChange(asset, { ...asset, x: 12, obstacle })).toBe("moved");
});
