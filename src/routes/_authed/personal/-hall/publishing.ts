import { api } from "@/convex/api";
import { ConvexError } from "convex/values";
import type { ConvexClient } from "convex/browser";
import { connectSession } from "../../../../../engine-bridge/session";
import type { Texture } from "../../../../../engine-bridge";

async function editorRequest<T>(request: Promise<T>) {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ConvexError && typeof error.data === "string") throw new Error(error.data);
    throw new Error("Publishing unavailable. Try again.");
  }
}

export function connectHallPublishing(
  client: ConvexClient | null | undefined,
  viewport: HTMLElement,
  floor: HTMLElement,
  textures: Texture[],
  editor = false,
) {
  if (!client) return connectSession(viewport, floor, textures);
  return connectSession(viewport, floor, textures, {
    subscribe: (update) => client.onUpdate(api.hallPublishing.live, {}, update, () => update(null)),
    publishing: editor
      ? {
          state: (args) => editorRequest(client.query(api.hallPublishing.state, args)),
          history: (args) => editorRequest(client.query(api.hallPublishing.history, args)),
          load: (args) => editorRequest(client.query(api.hallPublishing.load, args)),
          save: (args) => editorRequest(client.action(api.hallUpload.save, args)),
          publish: (args) => editorRequest(client.mutation(api.hallPublishing.publish, args)),
          rollback: (args) => editorRequest(client.mutation(api.hallPublishing.rollback, args)),
        }
      : undefined,
  });
}
