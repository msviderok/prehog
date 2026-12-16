import { connectFloor } from "./floor";
import type { Texture } from "./index";
import { createFloorLayer, publishedSurface } from "./live-floor";
import type { Draft, PublishedFloor, PublishingTransport } from "./publishing";

type HallPublishing = Omit<PublishingTransport, "load"> & {
  load: (args: { version: number }) => Promise<{ draft: Draft; floor: PublishedFloor }>;
};
type Options = {
  subscribe?: (update: (floor: PublishedFloor | null) => void) => () => void;
  publishing?: HallPublishing;
};

export function connectSession(
  viewport: HTMLElement,
  floor: HTMLElement,
  textures: Texture[],
  options: Options = {},
) {
  const layer = createFloorLayer(floor);
  const unsubscribe = options.subscribe?.((view) => {
    void layer.setLive(publishedSurface(view, textures));
  });

  const actions = options.publishing;
  const sources = new Map<string, string>();
  const stop = connectFloor(
    viewport,
    floor,
    textures,
    actions
      ? {
          ...actions,
          async load(args) {
            const { draft, floor: view } = await actions.load(args);
            const src = publishedSurface(view, textures)?.src;
            if (src) sources.set(draft.material.name, src);
            return draft;
          },
        }
      : null,
    layer,
    (name) => sources.get(name),
  );
  return () => {
    stop();
    unsubscribe?.();
    layer.dispose();
  };
}
