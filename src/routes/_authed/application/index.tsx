import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import { behaviours, encounters, WalkthroughParts } from './-scenery'
import { WalkthroughHud } from './-walkthrough/WalkthroughHud'
import { WalkthroughContext, createWalkthrough } from './-walkthrough/store'

export const Route = createFileRoute('/_authed/application/')({
  staticData: { scene: 'application' },
  loader: ({ context, route }) => loadScene(context, 'application', route.id),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component() {
    const loaded = Route.useLoaderData()
    const walkthrough = createWalkthrough()
    return (
      <WalkthroughContext.Provider value={walkthrough}>
        <Scene.Root scene={loaded().revisions.layout.snapshot.scene}>
          <Scene.Layout encounters={encounters} revisions={loaded().revisions} behaviours={behaviours} showPopovers={false}>
            <WalkthroughParts />
          </Scene.Layout>
        </Scene.Root>
        <WalkthroughHud />
      </WalkthroughContext.Provider>
    )
  },
})
