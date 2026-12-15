export type Texture = { name: string; src: string };
export type Material = { name: string; tile: number; opacity: number; hue: number };
export const original: Material = {
  name: "Wood_13-256x256.png",
  tile: 256,
  opacity: 100,
  hue: 120,
};
export const ranges = { tile: [32, 512], opacity: [0, 100], hue: [0, 360] } as const;

export type Command =
  | { type: "floor.inspect"; enabled: boolean }
  | { type: "floor.apply"; material: Material };

export type HallEvent =
  | { type: "prehog.hall"; ready: true; textures: Texture[] }
  | { type: "prehog.hall"; ready: false }
  | { type: "floor.selected" | "floor.escape" | "floor.applied" }
  | { type: "floor.failed"; name: string };

export function isHallEvent(
  event: MessageEvent,
  frame: Window | null,
): event is MessageEvent<HallEvent> {
  if (!frame || event.source !== frame || event.origin !== location.origin) return false;
  const data = event.data;
  if (data?.type === "floor.failed") return typeof data.name === "string";
  if (data?.type !== "prehog.hall") {
    return ["floor.selected", "floor.escape", "floor.applied"].includes(data?.type);
  }
  if (data.ready === false) return true;
  return (
    data.ready === true &&
    Array.isArray(data.textures) &&
    data.textures.every(
      (item: Texture) =>
        typeof item?.name === "string" &&
        typeof item.src === "string" &&
        URL.canParse(item.src, location.href) &&
        new URL(item.src, location.href).origin === location.origin,
    ) &&
    data.textures.some((item: Texture) => item.name === original.name)
  );
}

export function validMaterial(value: Material) {
  return (
    typeof value?.name === "string" &&
    (Object.keys(ranges) as (keyof typeof ranges)[]).every((key) => {
      const [min, max] = ranges[key];
      return Number.isInteger(value[key]) && value[key] >= min && value[key] <= max;
    })
  );
}
