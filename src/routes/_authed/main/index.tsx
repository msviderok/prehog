import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import { behaviours, encounters } from './-scenery'
import { createGuide, GuideContext } from './-tour/guide'
import { HawgOnTheStreet } from './-tour/Hawg'

export const Route = createFileRoute('/_authed/main/')({
  staticData: { scene: 'main' },
  loader: ({ context }) => loadScene(context, 'main'),
  component() {
    const loaded = Route.useLoaderData()
    const guide = createGuide()
    return (
      <GuideContext.Provider value={guide}>
        <Scene.Root scene={loaded().revisions.layout.snapshot.scene}>
          <Scene.Layout
            encounters={encounters}
            revisions={loaded().revisions}
            behaviours={behaviours}
            arrange={guide.arrange}
          >
            <HawgOnTheStreet />
          </Scene.Layout>
        </Scene.Root>
      </GuideContext.Provider>
    )
  },
})
