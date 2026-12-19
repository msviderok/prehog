import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import { encounters } from './-scenery'

export const Route = createFileRoute('/_authed/pet/')({
  staticData: { scene: 'pet' },
  loader: ({ context, route }) => loadScene(context, 'pet', route.id),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component() {
    const loaded = Route.useLoaderData()
    return (
      <Scene.Root scene={loaded().revisions.layout.snapshot.scene}>
        <Scene.Layout encounters={encounters} revisions={loaded().revisions} />
      </Scene.Root>
    )
  },
})
