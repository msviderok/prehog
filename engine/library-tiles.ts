export const tileSizes = [16, 32, 64] as const;
export type Crop = { x: number; y: number; size: (typeof tileSizes)[number] };

const packId = /^\d{1,16}-\d{1,16}$/;
const hash = /^[0-9a-f]{64}$/;
const tilePattern =
  /^(\d{1,16}-\d{1,16}):([0-9a-f]{64}):(0|[1-9]\d{0,7}):(0|[1-9]\d{0,7}):(16|32|64)$/;
export const libraryEndpoint = "/engine/library/";

export function validPackId(value: string) {
  return packId.test(value);
}

export function validImageHash(value: string) {
  return hash.test(value);
}

export function tileId(pack: string, digest: string, crop: Crop) {
  return `${pack}:${digest}:${crop.x}:${crop.y}:${crop.size}`;
}

export function parseTileId(value: string) {
  const match = tilePattern.exec(value);
  if (!match) return undefined;
  const size = Number(match[5]) as Crop["size"];
  const x = Number(match[3]);
  const y = Number(match[4]);
  if (x % size || y % size || x + size > 16777216 || y + size > 16777216) return undefined;
  return { pack: match[1]!, hash: match[2]!, crop: { x, y, size } };
}

export function tileGrid(width: number, height: number, size: Crop["size"]) {
  return { columns: Math.floor(width / size), rows: Math.floor(height / size) };
}

export function fitsCrop(crop: Crop, width: number, height: number) {
  const { columns, rows } = tileGrid(width, height, crop.size);
  return (
    tileSizes.includes(crop.size) &&
    Number.isInteger(crop.x / crop.size) &&
    Number.isInteger(crop.y / crop.size) &&
    crop.x >= 0 &&
    crop.y >= 0 &&
    crop.x / crop.size < columns &&
    crop.y / crop.size < rows
  );
}

export function cropAt(
  column: number,
  row: number,
  size: Crop["size"],
  width: number,
  height: number,
): Crop | undefined {
  const { columns, rows } = tileGrid(width, height, size);
  if (!columns || !rows) return undefined;
  return {
    x: Math.min(columns - 1, Math.max(0, Math.floor(column))) * size,
    y: Math.min(rows - 1, Math.max(0, Math.floor(row))) * size,
    size,
  };
}

export function tileUrl(id: string) {
  return libraryEndpoint + "tile/" + id;
}
