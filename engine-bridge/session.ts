import { connectFloor } from "./floor";
import type { Texture } from "./index";
import { createFloorLayer, publishedSurface } from "./live-floor";
import type { Draft, PublishedFloor, PublishingRequest, PublishingTransport } from "./publishing";

type HallPublishing = Omit<PublishingTransport, "load"> & {
  load: (args: { version: number }) => Promise<{ draft: Draft; floor: PublishedFloor }>;
};
type Options = {
  subscribe?: (update: (floor: PublishedFloor | null) => void) => () => void;
  publishing?: HallPublishing;
};

let sidebar: Window | undefined;
let connect: ((peer: Window) => () => void) | undefined;
let disconnect: (() => void) | undefined;

function sync() {
  disconnect?.();
  disconnect = sidebar && connect ? connect(sidebar) : undefined;
}

export function attachSidebar(peer: Window | undefined) {
  sidebar = peer;
  sync();
}

export function registerHall(viewport: HTMLElement, floor: HTMLElement, textures: Texture[], options: Options = {}) {
  const layer = createFloorLayer(floor);
  const unsubscribe = options.subscribe?.((view) => { void layer.setLive(publishedSurface(view, textures)); });
  const register = (peer: Window) => {
    const actions = options.publishing;
    let loaded: { name: string; src?: string } | undefined;
    const controller = new AbortController();
    const { signal } = controller;
    async function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== peer) return;
      const request: PublishingRequest = event.data;
      if (request?.type !== "publishing.request" || !Number.isSafeInteger(request.id) ||
          !request.args || typeof request.args !== "object") return;
      const respond = (payload: { result: unknown } | { error: string }) => {
        if (!signal.aborted) peer.postMessage({ type: "publishing.response", id: request.id, ...payload }, location.origin);
      };
      try {
        if (!actions) {
          respond({ error: "Publishing unavailable." });
          return;
        }
        switch (request.method) {
          case "load": {
            const result = await actions.load(request.args);
            loaded = { name: result.draft.material.name, src: publishedSurface(result.floor, textures)?.src };
            respond({ result: result.draft });
            break;
          }
          case "state": respond({ result: await actions.state(request.args) }); break;
          case "history": respond({ result: await actions.history(request.args) }); break;
          case "save": respond({ result: await actions.save(request.args) }); break;
          case "publish": respond({ result: await actions.publish(request.args) }); break;
          case "rollback": respond({ result: await actions.rollback(request.args) }); break;
          default: respond({ error: "Publishing unavailable." });
        }
      } catch (error) {
        respond({ error: error instanceof Error ? error.message : "Publishing unavailable." });
      }
    }
    window.addEventListener("message", receive, { signal });
    const stop = connectFloor(viewport, floor, textures, peer, layer, (name) => loaded?.name === name ? loaded.src : undefined);
    return () => {
      controller.abort();
      stop();
    };
  };
  connect = register;
  sync();
  return () => {
    if (connect === register) {
      connect = undefined;
      sync();
    }
    unsubscribe?.();
    layer.dispose();
  };
}
