import * as Scene from '../-components/Scene'
import { loadScene } from '../-components/liveScene'
import { createFileRoute } from '@tanstack/solid-router'
import { behaviours, encounters, Introduction, StageAudio } from './-scenery'

export const Route = createFileRoute('/_authed/tour/')({
  staticData: { scene: 'tour' },
  loader: ({ context, route }) => loadScene(context, 'tour', route.id),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component() {
    const loaded = Route.useLoaderData()
    return (
      <Scene.Root scene={loaded().revisions.layout.snapshot.scene}>
        <Scene.Layout encounters={encounters} revisions={loaded().revisions} behaviours={behaviours} backdropContent={<Introduction />}>
          <StageAudio />
        </Scene.Layout>
      </Scene.Root>
    )
  },
})
