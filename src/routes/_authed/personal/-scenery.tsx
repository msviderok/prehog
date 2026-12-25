import * as InteractiveNode from '../-components/interactive-layer'
import type { EncounterRegistry } from '../-components/sceneRegistry'

export const encounters = {
  'go-back': (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Hint choice={{ key: 'E', label: 'Go back', goTo: 'main' }} />
    </InteractiveNode.Root>
  ),
} satisfies EncounterRegistry
