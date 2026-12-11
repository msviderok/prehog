import * as Scene from '@/routes/_authed/-components/Scene'
import { preloadAssets } from '@/lib/utils'
import { createFileRoute } from '@tanstack/solid-router'
import { Scenery } from './-scenery'
import { WalkthroughHud } from './-walkthrough/WalkthroughHud'
import { WalkthroughContext, createWalkthrough } from './-walkthrough/store'

export const Route = createFileRoute('/_authed/application/')({
  staticData: { scene: 'application' },
  loader: ({ route }) => ({ links: preloadAssets(route.id) }),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component() {
    const walkthrough = createWalkthrough()
    return (
      <WalkthroughContext.Provider value={walkthrough}>
        <Scene.Root>
          <Scene.Background routeId="/_authed/application/" asset="BG.png" />
          <Scenery />
        </Scene.Root>
        <WalkthroughHud />
      </WalkthroughContext.Provider>
    )
  },
})
