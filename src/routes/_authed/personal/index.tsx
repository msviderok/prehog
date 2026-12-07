import * as Scene from '@/routes/_authed/-components/Scene'
import { createFileRoute } from '@tanstack/solid-router'
import { Scenery } from './-scenery'

export const Route = createFileRoute('/_authed/personal/')({
  staticData: { scene: 'personal' },
  component() {
    return (
      <Scene.Root>
        <Scene.Background routeId="//" asset="bg_pattern.png" class="bg-auto bg-repeat" />
        <Scenery />
      </Scene.Root>
    )
  },
})
