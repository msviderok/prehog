import type { Material, Texture } from "./index";
import type { PublishingOperations, PublishingMethod } from "./publishing";

export type EditableObject = { readonly id: "floor"; readonly label: string };

export type HallPublishing = {
  [M in PublishingMethod]: (
    args: PublishingOperations[M]["args"],
  ) => Promise<PublishingOperations[M]["result"]>;
};

export type HallApi = {
  readonly textures: readonly Texture[];
  readonly objects: readonly EditableObject[];
  /** Viewport-space rect of an editable object, or null when it is not on screen. */
  rectOf(id: EditableObject["id"]): DOMRect | null;
  /** Shows (id) or clears (null) the editable outline in the game. */
  highlight(id: EditableObject["id"] | null): void;
  /** Decodes, then swaps in a local override. Resolves false when the image failed (the previous image stays). */
  apply(material: Material): Promise<boolean>;
  /** Drops the local override so the live floor shows again. */
  clear(): void;
  /** Moves keyboard focus into the game viewport. */
  focusGame(): void;
  /** Present only in DEV with an authenticated admin client; null otherwise. */
  readonly publishing: HallPublishing | null;
};

// The editor and game have separate client bundles. Share the current registration.
const scope = globalThis as typeof globalThis & {
  __prehogHall?: { api: HallApi | null; listeners: Set<(api: HallApi | null) => void> };
};
const registry = (scope.__prehogHall ??= {
  api: null,
  listeners: new Set<(api: HallApi | null) => void>(),
});
function update(api: HallApi | null) {
  registry.api = api;
  for (const listener of registry.listeners) listener(api);
}
export function provideHall(api: HallApi) {
  update(api);
  return () => {
    if (currentHall() === api) update(null);
  };
}
export function currentHall(): HallApi | null {
  return registry.api;
}
export function onHall(listener: (api: HallApi | null) => void) {
  registry.listeners.add(listener);
  listener(currentHall());
  return () => {
    registry.listeners.delete(listener);
  };
}
