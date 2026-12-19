import { PopoverDescription, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Asset } from '@/routes/_authed/-components/Asset'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { PosthogJobApplication, type JobApplicationSectionId } from './-PosthogJobApplication'
import { Scorecard } from './-walkthrough/Scorecard'
import { SpeakCaret } from './-walkthrough/SpeakCaret'
import { stopsById, useWalkthrough } from './-walkthrough/store'
import type { StopId } from './-walkthrough/types'
import type { EncounterElement } from '../-components/scene-geometry'
import type { BehaviourRegistry, EncounterRegistry } from '../-components/sceneRegistry'
import './-floor.css'


export const encounters = {
  door: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point} pip>
        <InteractiveNode.Marker.Pip {...point} label="Go back" preferNearest goTo="main" />
      </InteractiveNode.Marker.Root>
    </InteractiveNode.Root>
  ),
  values: (point) => <Stop point={point} id="values" section="content-section-1" />,
  role: (point) => <Stop point={point} id="role" section="content-section-2" />,
  requirements: (point) => <Stop point={point} id="requirements" section="content-section-4" />,
  nice: (point) => <Stop point={point} id="nice" section="content-section-5" />,
} satisfies EncounterRegistry

export const behaviours = {
  hog_donotcross: { parts: () => <SpeakCaret for="values" /> },
  truck: {
    class: () => 'animate-truckMoving',
    parts: ({ element }) => (
      <>
        <Asset
          routeId="/_authed/application/"
          asset="truck_wheel.png"
          scale={element.scale}
          class="top-[unset] right-[34.2%] bottom-[2.5%] left-[unset] z-1 origin-center animate-truckWheelSpin [--tx:0]"
        />
        <Asset
          routeId="/_authed/application/"
          asset="truck_wheel.png"
          scale={element.scale}
          class="top-[unset] bottom-[2.5%] left-[2%] z-1 origin-center rotate-45 animate-truckWheelSpin delay-75 [--tx:0]"
        />
        <SpeakCaret for="requirements" />
      </>
    ),
  },
  'hog-drill': { style: { '--asset-extra-filter': 'saturate(1.1)' }, parts: () => <SpeakCaret for="role" /> },
  hog_noting: { parts: () => <SpeakCaret for="nice" /> },
} satisfies BehaviourRegistry

const stopTitles = {
  values: 'Things We Care About',
  role: "Who We're Looking For & What You'll Do",
  requirements: 'Requirements',
  nice: 'Nice to Have & Full Spec',
} satisfies Record<StopId, string>

function Stop(props: { point: EncounterElement; id: StopId; section: JobApplicationSectionId }) {
  const { interaction } = useGlobalState()
  const walkthrough = useWalkthrough()
  return (
    <InteractiveNode.Root id={props.point.id}>
      <InteractiveNode.Marker.Root {...props.point} pip>
        <InteractiveNode.Marker.Pip
          {...props.point}
          label={stopsById[props.id].marker}
          preferNearest
          visited={walkthrough.visited().has(props.id)}
          onInteract={() => void walkthrough.openStop(props.id, props.point)}
        />
      </InteractiveNode.Marker.Root>
      <InteractiveNode.Popover anchorX={props.point.x} anchorY={props.point.y - (props.id === 'nice' ? 30 : 16)}
        positionerProps={{ side: 'top', align: props.id === 'values' ? 'start' : props.id === 'nice' ? 'end' : 'center', class: 'max-w-96' }}>
        <PopoverHeader>
          <PopoverTitle>{stopTitles[props.id]}</PopoverTitle>
        </PopoverHeader>
        <PopoverDescription>{stopsById[props.id].teaser}</PopoverDescription>
      </InteractiveNode.Popover>
      <InteractiveNode.Dialog class="gap-0">
        <PosthogJobApplication activeSection={props.section} onClose={() => interaction.finish()} />
      </InteractiveNode.Dialog>
    </InteractiveNode.Root>
  )
}

export function WalkthroughParts() {
  const { player } = useGlobalState()
  const walkthrough = useWalkthrough()
  return (
    <>
      <InteractiveNode.Root id="walkthrough-scorecard">
        <InteractiveNode.Dialog class="aw-scorecard-frame gap-0">
          <Scorecard />
        </InteractiveNode.Dialog>
      </InteractiveNode.Root>
        <div
          class="asset aw-avatar-caret-anchor"
          data-x={walkthrough.avatarX()}
          data-y={player.floorPosition().y - 40}
          data-width={300}
          data-height={1}
        >
          <SpeakCaret for="me" />
        </div>
    </>
  )
}
