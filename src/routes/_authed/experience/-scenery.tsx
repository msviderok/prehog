import { SOUNDS } from '@/audio'
import { phone } from '@/components/game-ui/phone/phone'
import { scan } from '@/components/game-ui/phone/scan'
import { scanned } from '@/components/game-ui/phone/scanned'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { createEffect, For, on, onCleanup, Show } from 'solid-js'
import { useGlobalState } from '../-components/GlobalStateContext'
import { StageCard } from './-StageCard'
import { PostHogImaginationDialog } from './-PostHogImaginationDialog'
import { EXPERIENCE_STAGES, periodOf, type ExperienceStageConfig } from './-experienceStages'
import { CapstoneSign, StageSign } from './-StageSign'
import { isStageSceneAssetTransitioning, isStageTransitionPending, openStageWithTransition } from './-viewTransition'

import type { EncounterElement } from '../-components/scene-geometry'
import type { Behaviour, BehaviourRegistry, EncounterRegistry } from '../-components/sceneRegistry'

const STAGE_KEYS = new Set<string>([...EXPERIENCE_STAGES.map((s) => s.id), 'stage5'])

export function StageAudio() {
  const { popover, interaction, gameState } = useGlobalState()

  const isStageNode = (id: string) => STAGE_KEYS.has(gameState.encounterKey(id) ?? '')

  createEffect(
    on(
      () => ({ activeId: popover.activeNodeId(), interacting: interaction.isActive() }),
      ({ activeId, interacting }, prev) => {
        const isFloating = Boolean(activeId && isStageNode(activeId) && !interacting)
        const wasFloating = Boolean(prev?.activeId && isStageNode(prev.activeId) && !prev.interacting)

        if (isFloating) {
          if (!wasFloating || activeId !== prev?.activeId) SOUNDS.effects.stageAssetLift.play()
        } else if (wasFloating && !interacting) {
          SOUNDS.effects.stageAssetDrop.play()
        }
      },
    ),
  )

  return null
}

export function Introduction() {
  return (
    <div class="absolute top-10 left-20">
      <div class="flex max-w-200 flex-col gap-4 text-3xl leading-snug text-ph-light-beige">
        <p class="text-[6rem] leading-none comic">Experience</p>
        <p class="whitespace-nowrap">From PHP dev to whatever I am today, one stage at a time.</p>
      </div>
    </div>
  )
}

export const encounters = {
  door: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="main" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Hint choice={{ key: 'E', label: 'Go back', goTo: 'main' }} />
    </InteractiveNode.Root>
  ),
  ...Object.fromEntries(
    EXPERIENCE_STAGES.map((stage) => [
      stage.id,
      (point: EncounterElement) => <PastWorkStage stage={stage} point={point} />,
    ]),
  ),
  stage5: Stage5,
} satisfies EncounterRegistry

function stageBehaviour(id: string): Behaviour {
  return {
    encounter: id,
    class: () => cn(isStageSceneAssetTransitioning(id) && '[view-transition-name:stage-asset]'),
  }
}

export const behaviours: BehaviourRegistry = {
  ...Object.fromEntries(EXPERIENCE_STAGES.map(({ id }) => [id, stageBehaviour(id)])),
  stage5: stageBehaviour('stage5'),
}

/** The years as they stand on the sign, one below the other. */
const yearsOf = (stage: ExperienceStageConfig) => periodOf(stage).split(/(?=–)/)
/** How far the sign is above the marker, in world units. */
const SIGN_UP = 20

/** What is painted on this scene besides its layout, while nobody is in it. */
export function Still(props: { encounters: readonly EncounterElement[] }) {
  return (
    <>
      <Introduction />
      <For each={props.encounters}>
        {(point) => (
          <>
            <Show when={EXPERIENCE_STAGES.find((stage) => stage.id === point.encounter)}>
              {(stage) => <StageSign stage={stage().id} years={yearsOf(stage())} x={point.x} y={point.y - SIGN_UP} />}
            </Show>
            <Show when={point.encounter === 'stage5'}>
              <CapstoneSign x={point.x} y={point.y - SIGN_UP} />
            </Show>
          </>
        )}
      </For>
    </>
  )
}

/** This close to the middle of the sign, in px of the scene, they can read it whichever way they look. */
const IN_FRONT_PX = 40

function useAtStage(point: EncounterElement) {
  const { interaction, popover } = useGlobalState()
  return () => popover.activeNodeId() === point.id && !interaction.isActive()
}

function PastWorkStage(props: { stage: ExperienceStageConfig; point: EncounterElement }) {
  const { gameState, player } = useGlobalState()
  const { id } = props.stage
  const atStage = useAtStage(props.point)
  const seen = () => scanned.has(id)

  function open() {
    if (!phone.available()) return
    const ahead = (props.point.x - player.x) * gameState.scene('experience').static.worldUnitX
    const away = player.facingDirection() === 'left' ? ahead > IN_FRONT_PX : ahead < -IN_FRONT_PX
    if (!seen() && away) player.face(ahead < 0 ? -1 : 1)
    scan.start({ stage: id, years: yearsOf(props.stage), domain: props.stage.sites()[0]!.domain })
  }

  createEffect(() => atStage() && onCleanup(scan.standAt(open)))

  return (
    <InteractiveNode.Root id={props.point.id}>
      <StageSign
        stage={id}
        years={yearsOf(props.stage)}
        x={props.point.x}
        y={props.point.y - SIGN_UP}
        lit={atStage()}
      />
      <InteractiveNode.Marker.Root {...props.point} />
      <StageCard
        piece={id}
        title={props.stage.title}
        hook={props.stage.hook}
        scanned={seen()}
        choice={{
          key: 'E',
          get label() {
            return seen() ? 'Open site' : 'Scan code'
          },
          onInteract: open,
        }}
      />
    </InteractiveNode.Root>
  )
}

function Stage5(point: EncounterElement) {
  const { interaction } = useGlobalState()
  const stageId = 'stage5'
  const atStage = useAtStage(point)

  const open = () => {
    if (isStageTransitionPending(stageId)) return
    openStageWithTransition(stageId, () => {
      interaction.start({
        type: 'dialog',
        nodeId: point.id,
        onStart: () => {},
        onFinish: () => {},
      })
    })
  }

  return (
    <InteractiveNode.Root id={point.id}>
      <CapstoneSign x={point.x} y={point.y - SIGN_UP} lit={atStage()} />
      <InteractiveNode.Marker.Root {...point} />
      <StageCard
        piece={stageId}
        title="Imagining PostHog"
        hook="Week 1 to Year 1 at PostHog, and you pick the path."
        choice={{ key: 'E', label: 'Tell me more!', onInteract: open }}
      />
      <PostHogImaginationDialog
        stageId={stageId}
        asset="stage4.png"
        assetAlt="Stage 5 — Imagining PostHog (2025 and beyond)"
      />
    </InteractiveNode.Root>
  )
}
