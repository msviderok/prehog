import type { Snapshot } from "../../../engine-bridge/layout-types";

export type ImageUse = ReadonlyMap<string, readonly string[]>;
export const imageKey = (pack: string, hash: string) => pack + ":" + hash;

/** Which scenes show each image that came from a pack. */
export function imageUse(scenes: Iterable<readonly [scene: string, Snapshot | null]>): ImageUse {
  const use = new Map<string, string[]>();
  for (const [scene, snapshot] of scenes) {
    if (!snapshot || !("elements" in snapshot)) continue;
    for (const element of snapshot.elements) {
      if (element.kind !== "asset" || !element.upload) continue;
      const { packId, originalHash } = element.upload.credit;
      const key = imageKey(packId, originalHash);
      const names = use.get(key) ?? [];
      if (!names.includes(scene)) use.set(key, [...names, scene]);
    }
  }
  return use;
}

/** The scenes that show any image of a pack at this path: a file, a folder or, without one, all of it. */
export function scenesWith(
  use: ImageUse,
  pack: string,
  path: string,
  images: readonly { file: string; sha256: string }[],
) {
  const names = images
    .filter(({ file }) => !path || file === path || file.startsWith(path + "/"))
    .flatMap(({ sha256 }) => use.get(imageKey(pack, sha256)) ?? []);
  return [...new Set(names)];
}
