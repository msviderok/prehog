import { createSignal, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { useInteractiveNode } from '../-components/interactive-layer/context'
import { useSceneContext } from '../-components/Scene.context'
import type { EncounterElement } from '../-components/scene-geometry'
import type { BehaviourRegistry, EncounterRegistry, Speaker } from '../-components/sceneRegistry'
import { PosthogJobApplication } from './-PosthogJobApplication'
import { CUTS, towerTop, type CutName } from './-site/cuts'
import { TOWER_AT } from './-site/layout'
import { Carried, pieces } from './-site/pieces'
import { SiteTalk } from './-site/SiteTalk'
import { useSite, type Spot } from './-site/site'
import './-site/site.css'

const hog = (cut: CutName, name: string): Speaker => ({
  piece: `cut:${cut}`,
  name,
  headX: CUTS[cut].headX!,
  outline: CUTS[cut].outline,
})
const thing = (cut: CutName, piece = `cut:${cut}`) => ({ piece, outline: CUTS[cut].outline })

const cast = {
  gate: hog('waver', 'Gatekeeper'),
  sign: hog('placard', 'Traffic control'),
  dig: hog('drill', 'Driller'),
  // Only who sits in it, not the whole truck.
  truck: { piece: 'cut:truck_body', name: 'Driver', headX: 470, outline: 'M205 212L610 212L610 720L205 720Z' },
  meeting: hog('back_hog', 'In a meeting'),
  office: hog('foreman', 'Foreman'),
  plot: thing('barrier'),
  spot: thing('mound', 'cut:dig-spot'),
  pile: thing('pile'),
  crane: thing('hoist'),
  // Nobody has this behaviour, so it is said from where the encounter is: by the player, on top of the tower.
  tower: { piece: 'player' },
} satisfies Record<Spot, Pick<Speaker, 'piece'> & Partial<Speaker>>

/** Nobody walks into the tower, so it has no marker. This is where the one on top of it stands. */
function TowerTop(props: { x: number }) {
  const { gameState } = useGlobalState()
  const { node } = useInteractiveNode<'popover'>()
  const { worldUnitY } = gameState.scene(useSceneContext()).static
  const site = useSite()
  const [size, setSize] = createSignal<Size>({ width: 0, height: 0 })
  const [hitbox, setHitbox] = createSignal<Hitbox>({ x1: 0, x2: 0, y1: 0, y2: 0 })
  node.data.marker = {
    get x() {
      return props.x
    },
    get y() {
      return (TOWER_AT.foot - towerTop(site.storeys()) - 8) / worldUnitY
    },
    reactive: { size, setSize, hitbox, setHitbox },
  }
  return null
}

function Encounter(props: { point: EncounterElement; spot: Spot }) {
  const { interaction } = useGlobalState()
  return (
    <InteractiveNode.Root id={props.point.id}>
      <Show when={props.spot !== 'tower'} fallback={<TowerTop x={props.point.x} />}>
        <InteractiveNode.Marker.Root {...props.point} />
      </Show>
      <SiteTalk spot={props.spot} speaker={cast[props.spot]} />
      <Show when={['truck', 'office', 'tower'].includes(props.spot)}>
        <InteractiveNode.Dialog class="gap-0">
          <PosthogJobApplication activeSection="content-section-1" onClose={() => interaction.finish()} />
        </InteractiveNode.Dialog>
      </Show>
    </InteractiveNode.Root>
  )
}

export const encounters = {
  exit: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Hint choice={{ key: 'E', label: 'Go back', goTo: 'main' }} />
    </InteractiveNode.Root>
  ),
  ...(Object.fromEntries(
    (Object.keys(cast) as Spot[]).map((spot) => [
      spot,
      (point: EncounterElement) => <Encounter point={point} spot={spot} />,
    ]),
  ) as Record<Spot, (point: EncounterElement) => ReturnType<typeof Encounter>>),
} satisfies EncounterRegistry

export const behaviours = pieces satisfies BehaviourRegistry

export function SiteParts() {
  const { player } = useGlobalState()
  return (
    <>
      <div data-site hidden />
      <Show when={player.renderedSlotRef() && player.ref}>
        {(hedgehog) => (
          <Portal mount={hedgehog()}>
            <Carried />
          </Portal>
        )}
      </Show>
    </>
  )
}
