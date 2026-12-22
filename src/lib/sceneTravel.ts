import type { ConvexHttpClient } from 'convex/browser'

let destination: CurrentScene | null = null
let lastClient: ConvexHttpClient | undefined

/**
 * Set while the player walks through a door. The game itself chose the destination, so the route
 * guards can skip the sign-in and "which scene are you in?" round trips a fresh page load needs.
 */
export const sceneTravel = {
  to: () => destination,
  client: () => (destination ? lastClient : undefined),
  remember(client: ConvexHttpClient) {
    // Never on the server, where this module is shared between visitors.
    if (typeof window !== 'undefined') lastClient = client
  },
  begin(scene: CurrentScene) {
    destination = scene
  },
  end() {
    destination = null
  },
}
