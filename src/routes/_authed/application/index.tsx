import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import { behaviours, encounters, SiteParts } from './-scenery'
import { createSite, SiteContext } from './-site/site'

export const Route = createFileRoute('/_authed/application/')({
  staticData: { scene: 'application' },
  loader: ({ context }) => loadScene(context, 'application'),
  component() {
    const loaded = Route.useLoaderData()
    const site = createSite()
    return (
      <SiteContext.Provider value={site}>
        <Scene.Root scene={loaded().revisions.layout.snapshot.scene}>
          <Scene.Layout
            encounters={encounters}
            revisions={loaded().revisions}
            behaviours={behaviours}
            arrange={site.arrange}
          >
            <SiteParts />
          </Scene.Layout>
        </Scene.Root>
      </SiteContext.Provider>
    )
  },
})
