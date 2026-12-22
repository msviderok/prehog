import { boot } from '@/lib/boot'
import { createRouter, ErrorComponent } from '@tanstack/solid-router'
import { onMount } from 'solid-js'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const router = createRouter({
    routeTree,
    defaultStructuralSharing: true,
    defaultPendingMs: 0,
    context: { convexHttpClient: undefined as any },
    defaultErrorComponent(props) {
      console.trace(props.error)
      boot.fail()
      return <ErrorComponent {...props} />
    },
    defaultNotFoundComponent() {
      onMount(boot.finish)
      return <p>Not Found</p>
    },
  })

  if (import.meta.env.DEV && typeof window !== 'undefined') {
    router.subscribe('onResolved', () => {
      window.dispatchEvent(new Event('prehog:navigation'))
    })
  }

  return router
}

declare module '@tanstack/solid-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }

  interface HistoryState {
    clerkToken?: string | null // add your custom property here
  }

  interface StaticDataRouteOption {
    scene: CurrentScene | null
  }
}
