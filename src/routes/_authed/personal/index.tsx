import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import * as InteractiveNode from '../-components/interactive-layer'
import type { EncounterRegistry } from '../-components/sceneRegistry'

const encounters = {
  'go-back': (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point}>
        <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
      </InteractiveNode.Marker.Root>
    </InteractiveNode.Root>
  ),
} satisfies EncounterRegistry

export const Route = createFileRoute('/_authed/personal/')({
  staticData: { scene: 'personal' },
  loader: ({ context, route }) => loadScene(context, 'personal', route.id),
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
