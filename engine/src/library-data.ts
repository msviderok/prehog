import { libraryEndpoint } from "../../engine-bridge/tiles.ts";
import type { Texture } from "../../engine-bridge";
import type { Crop } from "../../engine-bridge/tiles.ts";

export type ImageEntry = { file: string; sha256: string; width: number; height: number };
export type Pack = {
  id: string;
  title: string;
  creator: string | null;
  source: string | null;
  filename: string;
  uploadId: number;
  images: ImageEntry[];
};

export type Asset = Texture & {
  label: string;
  path: string;
  original: string;
  category: string;
  pack?: Pack;
  image?: ImageEntry;
  crop?: Crop;
};

export async function request<T>(
  action: string,
  params: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(libraryEndpoint + action + "?" + new URLSearchParams(params), {
    method: action === "import" || action === "register-tile" ? "POST" : "GET",
    headers: { "X-Prehog-Editor": "1" },
    signal,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Library unavailable");
  return result as T;
}
