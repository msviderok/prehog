export type Texture = { name: string; src: string };
export type Material = { name: string; tile: number; opacity: number; hue: number };
export const original: Material = {
  name: "Wood_13-256x256.png",
  tile: 256,
  opacity: 100,
  hue: 120,
};
export const ranges = { tile: [32, 512], opacity: [0, 100], hue: [0, 360] } as const;

export function validMaterial(value: Material) {
  return (
    typeof value?.name === "string" &&
    (Object.keys(ranges) as (keyof typeof ranges)[]).every((key) => {
      const [min, max] = ranges[key];
      return Number.isInteger(value[key]) && value[key] >= min && value[key] <= max;
    })
  );
}
