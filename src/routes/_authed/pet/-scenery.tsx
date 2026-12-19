import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import type { EncounterRegistry } from '../-components/sceneRegistry'

export const encounters = {
  door: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point}>
        <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
      </InteractiveNode.Marker.Root>
    </InteractiveNode.Root>
  ),
} satisfies EncounterRegistry
