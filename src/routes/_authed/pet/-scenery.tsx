import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import type { EncounterRegistry } from '../-components/sceneRegistry'

export const encounters = {
  door: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Hint choice={{ key: 'E', label: 'Go back', goTo: 'main' }} />
    </InteractiveNode.Root>
  ),
} satisfies EncounterRegistry
