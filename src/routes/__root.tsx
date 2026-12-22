import { TooltipProvider } from '@/components/ui/tooltip'
import { api } from '@/convex/api'
import { env } from '@/env'
import { authClerkServerFn } from '@/lib/server.functions'
import { boot } from '@/lib/boot'
import { guest } from '@/lib/guest'
import { sceneTravel } from '@/lib/sceneTravel'
import { BootScreen } from '@/loading/BootScreen'
import { assets } from '@/routeAssets.gen'
import { ClerkProvider } from '@/routes/-components/ClerkProvider'
import { ConvexClerkProvider } from '@/routes/-components/ConvexClerkProvider'
import { ClientOnly, createRootRouteWithContext, HeadContent, Outlet, redirect, Scripts } from '@tanstack/solid-router'
import { setupConvexHttp } from 'convex-solidjs'
import posthog from 'posthog-js'
import { onMount, Suspense, type ParentProps } from 'solid-js'
import { HydrationScript } from 'solid-js/web'
import styleCss from '../styles/index.css?url'
import { AudioManagerProvider } from '@/audio/AudioManagerProvider'
import type { ConvexHttpClient } from 'convex/browser'

export const Route = createRootRouteWithContext<{ convexHttpClient: ConvexHttpClient }>()({
  staticData: { scene: null },
  head: () => ({
    meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }],
    links: [{ rel: 'stylesheet', href: styleCss }],
  }),
  /**
   * Authentication is based on two parts:
   *  - Clerk JWT token
   *  - User's data present in Convex
   */
  async beforeLoad({ matches, location }) {
    const isDevGallery = import.meta.env.DEV && matches.some((m) => m.routeId === '/design-system')
    if (isDevGallery) return

    // Walking through a door: we already know who this is, so don't make them wait for it again.
    const travelling = sceneTravel.client()
    if (travelling) return { convexHttpClient: travelling }

    boot.step('spot', 0, 3)
    const clerkAuth = await authClerkServerFn()
    const isCurrentPathLogin = matches.some((m) => m.routeId === '/login')

    /** If there's no Clerk JWT token – redirect to login  */
    if (clerkAuth == null) {
      /** Unless the current path is '/login' – redirect to it */
      if (isCurrentPathLogin) return
      // Google and GitHub send people back to the page they left. Only the sign-in page can finish that.
      if (location.hash.includes('sso-callback')) throw redirect({ href: `/login#${location.hash}` })
      if (!guest.hasPass()) throw redirect({ to: '/login' })
      guest.start()
      boot.step('spot', 1, 3)
      return { convexHttpClient: setupConvexHttp(env.VITE_CONVEX_URL) }
    }

    const convexHttpClient = setupConvexHttp(env.VITE_CONVEX_URL)
    convexHttpClient.setAuth(clerkAuth.token)
    await convexHttpClient.mutation(api.users.ensureCurrent, { clerkUserId: clerkAuth.userId })
    boot.step('spot', 1, 3)
    sceneTravel.remember(convexHttpClient)
    // Signed in over a running guest game: that game takes it from here, see `useGuestUpgrade`.
    if (!guest.playing()) {
      guest.end()
      await guest
        .claimLook((look) => convexHttpClient.mutation(api.gameState.updateVisuals, look))
        .catch((error: unknown) => console.warn('Could not bring the guest outfit along', error))
    }
    return { convexHttpClient }
  },
  shellComponent() {
    return (
      <html class="dark size-full overflow-hidden">
        <head>
          <HydrationScript />
          <HeadContent />
        </head>
        <body
          class="size-full bg-background bg-size-[100px] bg-repeat font-sans font-base text-foreground"
          style={{ 'background-image': `url(${assets['//']['bg_pattern.png'].src})` }}
        >
          <BootScreen />
          <Suspense>
            <ClientOnly>
              <PosthogProvider>
                <TooltipProvider>
                  <ClerkProvider>
                    <ConvexClerkProvider>
                      <AudioManagerProvider>
                        <Outlet />
                      </AudioManagerProvider>
                    </ConvexClerkProvider>
                  </ClerkProvider>
                </TooltipProvider>
              </PosthogProvider>
            </ClientOnly>
          </Suspense>

          <Scripts />
        </body>
      </html>
    )
  },
})

function PosthogProvider(props: ParentProps) {
  onMount(() => {
    if (!window.location.host.includes('127.0.0.1') && !window.location.host.includes('localhost')) {
      posthog.init(env.VITE_POSTHOG_PROJECT_TOKEN, { api_host: env.VITE_POSTHOG_HOST, defaults: '2026-05-30' })
    }
  })

  return <>{props.children}</>
}
