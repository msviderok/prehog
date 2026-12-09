import { SOUNDS } from '@/audio'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { PopoverDescription, PopoverFooter, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { createEffect, For, on, onCleanup } from 'solid-js'
import { Asset } from '../-components/Asset'
import { useGlobalState } from '../-components/GlobalStateContext'
import { PostHogImaginationDialog } from './-PostHogImaginationDialog'
import { StageDialog } from './-StageDialog'
import { TOUR_STAGES, type TourStageConfig } from './-tourStages'
import {
  isStageSceneAssetTransitioning,
  isStageTransitionPending,
  openStageWithTransition,
} from './-viewTransition'

const MARKER_Y = 90
const POPOVER_Y = MARKER_Y - 18

const STAGE_NODE_IDS = new Set<string>([...TOUR_STAGES.map((s) => s.id), 'stage5'])

export function Scenery() {
  const { popover, interaction } = useGlobalState()

  createEffect(
    on(
      () => ({ activeId: popover.activeNodeId(), interacting: interaction.isActive() }),
      ({ activeId, interacting }, prev) => {
        const isFloating = Boolean(activeId && STAGE_NODE_IDS.has(activeId) && !interacting)
        const wasFloating = Boolean(prev?.activeId && STAGE_NODE_IDS.has(prev.activeId) && !prev.interacting)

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

  return (
    <>
      <Scene.Background.Bare class="-z-1">
        <Asset routeId="/_authed/tour/" asset="Plaster_08-256x256.png" repeat class="size-full opacity-70" />
        <Asset
          routeId="/_authed/tour/"
          asset="Wood_13-256x256.png"
          repeat
          class="top-[unset] bottom-0 h-60 w-full brightness-60 hue-rotate-120"
        />
        <Asset
          routeId="/_authed/tour/"
          asset="Dirt_05-128x128.png"
          repeat
          class="top-[unset] bottom-0 h-60 w-full opacity-50"
        />
        <Asset
          routeId="/_authed/application/"
          asset="pilar.png"
          class="top-[unset] bottom-55 -left-10 w-250 opacity-70 hue-rotate-335"
        />
        <Asset
          routeId="/_authed/application/"
          asset="pilar.png"
          class="top-[unset] -right-10 bottom-55 left-[unset] w-250 opacity-70 hue-rotate-335"
        />

        <Asset routeId="/_authed/tour/" asset="evolution.png" class="absolute-center-x brightness-70" />

        <div class="absolute top-10 left-20 translate-x-(--scene-tx)">
          <div class="flex max-w-200 flex-col gap-4 text-3xl leading-snug text-ph-light-beige">
            <p class="text-[6rem] leading-none comic">Experience</p>
            <p>
              So here is my journey. Feel free to roam around to check out my evolution from being a PHP dev working to
              whatever I am today.
            </p>
          </div>
        </div>
      </Scene.Background.Bare>

      <Scene.Elements>
        <Scene.Players />

        <InteractiveNode.Root id="door">
          <InteractiveNode.Preload.Route route="main" />
          <InteractiveNode.Marker.Root x={3} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
          </InteractiveNode.Marker.Root>
        </InteractiveNode.Root>

        <For each={TOUR_STAGES}>{(stage, idx) => <TourStage stage={stage} index={idx()} />}</For>

        <Stage5 />
      </Scene.Elements>
    </>
  )
}

function TourStage(props: { stage: TourStageConfig; index: number }) {
  const { interaction, popover } = useGlobalState()

  const periodLabel = () =>
    props.stage.period.label ??
    (props.stage.period.to ? `${props.stage.period.from} ${props.stage.period.to}` : String(props.stage.period.from))

  const handleOpen = () => {
    openStageWithTransition(props.stage.id, () => {
      interaction.start({
        type: 'dialog',
        nodeId: props.stage.id,
        onStart: () => {},
        onFinish: () => {},
      })
    })
  }

  return (
    <InteractiveNode.Root id={props.stage.id}>
      <Period class={props.stage.period.class} from={props.stage.period.from} to={props.stage.period.to} />
      <InteractiveNode.Marker.Root x={props.stage.markerX} y={MARKER_Y} />

      <InteractiveNode.Asset
        routeId="/_authed/tour/"
        asset={props.stage.asset.name}
        x={props.stage.asset.x}
        y={props.stage.asset.y}
        class={cn(isStageSceneAssetTransitioning(props.stage.id) && '[view-transition-name:tour-stage-asset]')}
      >
        <Asset
          data-asset-shadow=""
          routeId="/_authed/tour/"
          asset="shadow.png"
          x={0}
          y={props.stage.asset.shadowY}
          class={cn(props.stage.asset.shadowTxClass)}
          highlight={false}
        />
      </InteractiveNode.Asset>

      <InteractiveNode.Popover
        anchorX={props.stage.popover.anchorX}
        anchorY={POPOVER_Y}
        positionerProps={props.stage.popover.positionerProps}
      >
        <PopoverHeader>
          <PopoverTitle class={cn(props.stage.popover.titleItalic && 'italic')}>
            {props.stage.popover.title}
          </PopoverTitle>
        </PopoverHeader>
        <PopoverDescription class="text-base">
          {props.stage.popover.description()}
        </PopoverDescription>
        <PopoverFooter>
          <KeycapButton.Container>
            <KeycapButton.Keycap
              size="sm"
              hotkey="E"
              disabled={
                interaction.isActive() ||
                isStageTransitionPending(props.stage.id) ||
                popover.activeNodeId() !== props.stage.id
              }
              onPress={handleOpen}
            />
            <KeycapButton.Label>Tell me more!</KeycapButton.Label>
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
        items={props.stage.items}
      />
    </InteractiveNode.Root>
  )
}

function Stage5() {
  const { interaction, popover } = useGlobalState()
  const stageId = 'stage5'

  const handleOpen = () => {
    openStageWithTransition(stageId, () => {
      interaction.start({
        type: 'dialog',
        nodeId: stageId,
        onStart: () => {},
        onFinish: () => {},
      })
    })
  }

  return (
    <InteractiveNode.Root id={stageId}>
      <Period class="top-[70%] left-[79.9%]" from={2025} to="- ..." />
      <InteractiveNode.Marker.Root x={80.8} y={MARKER_Y} />

      <InteractiveNode.Asset
        routeId="/_authed/tour/"
        asset="stage4.png"
        x={75}
        y={20}
        class={cn(isStageSceneAssetTransitioning(stageId) && '[view-transition-name:tour-stage-asset]')}
      >
        <Asset
          data-asset-shadow=""
          routeId="/_authed/tour/"
          asset="shadow.png"
          x={0}
          y={40}
          class="[--tx:60px]"
          highlight={false}
        />
      </InteractiveNode.Asset>

      <InteractiveNode.Popover
        anchorX={80.8}
        anchorY={POPOVER_Y}
        positionerProps={{ side: 'top', align: 'center', class: 'max-w-100' }}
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
                interaction.isActive() || isStageTransitionPending(stageId) || popover.activeNodeId() !== stageId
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

function Period(props: { from: string | number; to?: string | number; class?: string }) {
  return (
    <div
      class={cn(
        'absolute flex translate-x-(--scene-tx) game-transform items-center gap-1 text-2xl font-bold tracking-wider text-black select-none',
        props.class,
      )}
    >
      <span>{props.from}</span>
      {props.to && <span>{props.to}</span>}
    </div>
  )
}
