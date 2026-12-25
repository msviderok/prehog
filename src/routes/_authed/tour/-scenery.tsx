import { SOUNDS } from '@/audio'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { phone } from '@/components/game-ui/phone/phone'
import { scan } from '@/components/game-ui/phone/scan'
import { PopoverDescription, PopoverFooter, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { createEffect, For, on, onCleanup, Show } from 'solid-js'
import { useGlobalState } from '../-components/GlobalStateContext'
import { PostHogImaginationDialog } from './-PostHogImaginationDialog'
import { StageDialog } from './-StageDialog'
import { StageSign } from './-StageSign'
import { TOUR_STAGES, type TourStageConfig } from './-tourStages'
import { isStageSceneAssetTransitioning, isStageTransitionPending, openStageWithTransition } from './-viewTransition'

import type { EncounterElement } from '../-components/scene-geometry'
import type { Behaviour, BehaviourRegistry, EncounterRegistry } from '../-components/sceneRegistry'

const STAGE_KEYS = new Set<string>([...TOUR_STAGES.map((s) => s.id), 'stage5'])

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
          if (!wasFloating || activeId !== prev?.activeId) {
            SOUNDS.effects.tourAssetLift.play()
          }
          SOUNDS.effects.tourAssetHover.start()
        } else {
          SOUNDS.effects.tourAssetHover.stop()
          if (wasFloating && !interacting) {
            SOUNDS.effects.tourAssetDrop.play()
          }
        }
      },
    ),
  )

  onCleanup(() => {
    SOUNDS.effects.tourAssetHover.stop(0.1)
  })

  return null
}

export function Introduction() {
  return (
    <div class="absolute top-10 left-20">
      <div class="flex max-w-200 flex-col gap-4 text-3xl leading-snug text-ph-light-beige">
        <p class="text-[6rem] leading-none comic">Experience</p>
        <p>
          Welcome to the walkthrour (walkthrough + tour, get it?). Feel free to roam around to check out my evolution
          from being a PHP dev working to whatever I am today.
        </p>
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
    TOUR_STAGES.map((stage, index) => [
      stage.id,
      (point: EncounterElement) => <TourStage stage={stage} index={index} point={point} />,
    ]),
  ),
  stage5: Stage5,
} satisfies EncounterRegistry

function stageBehaviour(id: string): Behaviour {
  return {
    encounter: id,
    class: () => cn(isStageSceneAssetTransitioning(id) && '[view-transition-name:tour-stage-asset]'),
  }
}

export const behaviours: BehaviourRegistry = {
  ...Object.fromEntries(TOUR_STAGES.map(({ id }) => [id, stageBehaviour(id)])),
  stage5: stageBehaviour('stage5'),
}

/** The years as they stand on the sign, one below the other. */
const yearsOf = ({ period }: TourStageConfig) => (period.label ?? String(period.from)).split(/(?=–)/)

/** What is painted on this scene besides its layout, while nobody is in it. */
export function Still(props: { encounters: readonly EncounterElement[] }) {
  return (
    <>
      <Introduction />
      <For each={props.encounters}>
        {(point) => (
          <Show when={TOUR_STAGES.find((stage) => stage.id === point.encounter)}>
            {(stage) => <StageSign stage={stage().id} years={yearsOf(stage())} x={point.x} y={point.y - 20} />}
          </Show>
        )}
      </For>
    </>
  )
}

/** How far next to the sign the hedgehog stands, so it is not in front of what it reads. In px of the scene. */
const ASIDE_PX = 205

function TourStage(props: { stage: TourStageConfig; index: number; point: EncounterElement }) {
  const { gameState, interaction, player, popover } = useGlobalState()

  const periodLabel = () =>
    props.stage.period.label ??
    (props.stage.period.to ? `${props.stage.period.from} ${props.stage.period.to}` : String(props.stage.period.from))

  const years = () => yearsOf(props.stage)

  const handleScan = () =>
    void scan.start({ stage: props.stage.id, years: years(), domain: props.stage.sites()[0]!.domain }, async () => {
      const { worldUnitX } = gameState.scene('tour').static
      const there = await player.autoWalkTo2D({ x: props.point.x - ASIDE_PX / worldUnitX, y: player.y })
      if (there) player.face(1)
      return there
    })

  createEffect(() => {
    if (popover.activeNodeId() === props.point.id && !interaction.isActive()) onCleanup(scan.standAt(handleScan))
  })

  return (
    <InteractiveNode.Root id={props.point.id}>
      <StageSign stage={props.stage.id} years={years()} x={props.point.x} y={props.point.y - 20} />
      <InteractiveNode.Marker.Root {...props.point} />

      <InteractiveNode.Popover
        anchorX={props.point.x + (props.stage.popover.offsetX ?? 0)}
        anchorY={props.point.y - 18}
        positionerProps={props.stage.popover.positionerProps}
      >
        <PopoverHeader>
          <PopoverTitle class={cn(props.stage.popover.titleItalic && 'italic')}>
            {props.stage.popover.title}
          </PopoverTitle>
        </PopoverHeader>
        <PopoverDescription class="text-base">{props.stage.popover.description()}</PopoverDescription>
        <PopoverFooter>
          <KeycapButton.Container>
            <KeycapButton.Keycap
              size="sm"
              hotkey="E"
              disabled={
                interaction.isActive() ||
                isStageTransitionPending(props.stage.id) ||
                popover.activeNodeId() !== props.point.id ||
                phone.isOpen() ||
                scan.busy()
              }
              onPress={handleScan}
            />
            <KeycapButton.Label>Scan the code</KeycapButton.Label>
          </KeycapButton.Container>
        </PopoverFooter>
      </InteractiveNode.Popover>

      <StageDialog
        stageId={props.stage.id}
        chapterLabel={`Chapter 0${props.index + 1}`}
        periodLabel={periodLabel()}
        title={props.stage.popover.title}
        asset={props.stage.asset.name}
        assetAlt={props.stage.asset.alt}
        sites={props.stage.sites}
      />
    </InteractiveNode.Root>
  )
}

function Stage5(point: EncounterElement) {
  const { interaction, popover } = useGlobalState()
  const stageId = 'stage5'

  const handleOpen = () => {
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
      <Period x={point.x - 0.9} y={point.y - 20} from={2025} to="- ..." />
      <InteractiveNode.Marker.Root {...point} />

      <InteractiveNode.Popover
        anchorX={point.x}
        anchorY={point.y - 18}
        positionerProps={{ side: 'top', align: 'center', class: 'max-w-[min(25rem,calc(100vw-3rem))]' }}
      >
        <PopoverHeader>
          <PopoverTitle>Imagining PostHog</PopoverTitle>
        </PopoverHeader>
        <PopoverDescription class="text-base">
          <p>What do I imagine being at PostHog looks like? Play through Week 1 to Year 1 and pick the path.</p>
        </PopoverDescription>
        <PopoverFooter>
          <KeycapButton.Container>
            <KeycapButton.Keycap
              size="sm"
              hotkey="E"
              disabled={
                interaction.isActive() || isStageTransitionPending(stageId) || popover.activeNodeId() !== point.id
              }
              onPress={handleOpen}
            />
            <KeycapButton.Label>Tell me more!</KeycapButton.Label>
          </KeycapButton.Container>
        </PopoverFooter>
      </InteractiveNode.Popover>

      <PostHogImaginationDialog
        stageId={stageId}
        asset="stage4.png"
        assetAlt="Stage 5 — Imagining PostHog (2025 and beyond)"
      />
    </InteractiveNode.Root>
  )
}

function Period(props: { from: string | number; to?: string | number; x: number; y: number }) {
  return (
    <div
      class="absolute z-2 flex game-transform items-center gap-1 text-2xl font-bold tracking-wider text-black select-none"
      style={{ left: `${props.x}%`, top: `${props.y}%` }}
    >
      <span>{props.from}</span>
      {props.to && <span>{props.to}</span>}
    </div>
  )
}
