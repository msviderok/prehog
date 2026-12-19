import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import { behaviours, encounters } from './-scenery'

export const Route = createFileRoute('/_authed/main/')({
  staticData: { scene: 'main' },
  loader: ({ context, route }) => loadScene(context, 'main', route.id),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component() {
    const loaded = Route.useLoaderData()
    return (
      <Scene.Root scene={loaded().revisions.layout.snapshot.scene}>
        <Scene.Layout encounters={encounters} revisions={loaded().revisions} behaviours={behaviours} />
      </Scene.Root>
    )
  },
})
