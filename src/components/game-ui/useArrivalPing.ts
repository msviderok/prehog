import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import { isPosthogEmail } from '@/lib/posthogEmail'
import { useConvexClerkAuth } from '@/routes/-components/ConvexClerkProvider'
import { useUser } from 'clerk-solidjs-tanstack-start'
import { useAction } from 'convex-solidjs'
import { createEffect } from 'solid-js'

/** Someone from PostHog is here: tell me without them having to ask. The server decides if it is true. */
export function useArrivalPing() {
  const auth = useConvexClerkAuth()
  const { user } = useUser()
  const announce = useAction(api.users.announceArrival)
  let announced = false

  createEffect(() => {
    if (announced || guest.playing() || !auth.isAuthenticated()) return
    if (!isPosthogEmail(user()?.primaryEmailAddress?.emailAddress)) return
    announced = true
    announce.mutate({}).catch((error: unknown) => console.warn('Could not announce the arrival', error))
  })
}
