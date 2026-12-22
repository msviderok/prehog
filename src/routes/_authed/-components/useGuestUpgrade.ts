import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import { useConvexClerkAuth } from '@/routes/-components/ConvexClerkProvider'
import { useClerk } from 'clerk-solidjs-tanstack-start'
import { useConvexClient } from 'convex-solidjs'
import { batch, createEffect, untrack } from 'solid-js'
import { useGlobalState } from './GlobalStateContext'

/** A guest signed in without leaving the page: carry on from the same spot, now with an account. */
export function useGuestUpgrade() {
  const auth = useConvexClerkAuth()
  const clerk = useClerk()
  const client = useConvexClient()
  const { player } = useGlobalState()
  let upgrading = false

  async function upgrade(clerkUserId: string) {
    if (!client) throw new Error('Convex client is not ready.')
    await client.mutation(api.users.ensureCurrent, { clerkUserId })
    const saved = await client.query(api.gameState.getMyInitialState, {})
    const claimed = await guest.claimLook((look) => client.mutation(api.gameState.updateVisuals, look))
    const look = claimed ?? saved
    // Their account may have been left in another room. They are on the street now.
    if (saved.scene !== 'main') await client.mutation(api.gameState.setScene, { scene: 'main', x: saved.x ?? 0 })
    await client.mutation(api.gameState.updateMyPosition, { x: player.x, y: player.y })
    batch(() => {
      player.setSkin(look.skin)
      player.setHat(look.hat)
      guest.end()
    })
  }

  createEffect(() => {
    const clerkUserId = clerk()?.user?.id
    if (!guest.playing() || !auth.isAuthenticated() || !clerkUserId || upgrading) return
    upgrading = true
    untrack(() => upgrade(clerkUserId))
      .catch((error: unknown) => {
        console.error('Could not continue the guest game', error)
        // Signed in either way, so a fresh load starts the normal game.
        window.location.assign('/main')
      })
      .finally(() => {
        upgrading = false
      })
  })
}
