import { PopoverDescription, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Asset } from '@/routes/_authed/-components/Asset'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { For, Show } from 'solid-js'
import { PosthogJobApplication, type JobApplicationSectionId } from './-PosthogJobApplication'
import { Scorecard } from './-walkthrough/Scorecard'
import { SpeakCaret } from './-walkthrough/SpeakCaret'
import { stopsById, useWalkthrough } from './-walkthrough/store'
import { depthOrder, type Rect } from './-walkthrough/scene-floor'
import { currentFloor, sceneSettings } from './-walkthrough/scene-settings'
import type { StopId } from './-walkthrough/types'
import { FLOOR, STOP_POS } from './-walkthrough/walkthroughState'
import './-floor.css'

const POPOVER_Y = 52
const classic = () => sceneSettings().markerStyle === 'classic'

export function Scenery() {
  const { interaction, player } = useGlobalState()

  const walkthrough = useWalkthrough()
  const notingFoot = FLOOR.colliders.find((c) => c.id === 'hog_noting')!.rect.y2

  return (
    <Scene.Elements>
      <Asset
        data-bg-town
        routeId="/_authed/application/"
        asset="bg_town.png"
        scale={1}
        height={420}
        class="w-full opacity-80 blur-[0.7px] hue-rotate-230 after:bg-size-[40%] after:bg-repeat-x"
      />

      <div data-scaffold class="relative scale-y-130 game-transform opacity-80">
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={-4} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={10} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={24} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={38} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={52} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={66} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={80} y={0} />
        <Asset routeId="/_authed/application/" asset="c_asset_wide.png" scale={1} x={94} y={0} />
      </div>

      <div data-pillars class="relative z-0 sepia-100">
        <div data-pillars-vertical>
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={-5}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={10}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={25}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={40}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={55}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={70}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={85}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto! after:bg-repeat-x"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={100}
            y={25}
            class="origin-center [--rz:-90deg] after:w-[150%] after:origin-center after:bg-auto after:bg-repeat-x"
          />
        </div>

        <Asset
          data-pillars-horizontal
          routeId="/_authed/application/"
          asset="pilar.png"
          scale={1}
          x={-5}
          y={1}
          class="w-[120%] after:bg-auto after:bg-repeat-x"
        />

        <Asset
          data-pillars-horizontal
          routeId="/_authed/application/"
          asset="pilar.png"
          scale={1}
          x={-10}
          y={-2}
          class="w-[120%] after:bg-auto after:bg-repeat-x"
        />
      </div>

      <Asset
        data-ladder
        routeId="/_authed/application/"
        asset="c_asset_ladder.png"
        scale={0.9}
        x={85}
        y={18}
        class="z-0 origin-center [--skx:2deg]"
      />

      <div data-truck-hog class="relative z-0">
        <Asset routeId="/_authed/application/" asset="hog_donotcross.png" scale={0.5} x={0} y={20}>
          <SpeakCaret for="values" />
        </Asset>
        <Asset routeId="/_authed/application/" asset="boxes.png" scale={0.3} x={60} y={3.6} />
        <Asset
          data-truck
          routeId="/_authed/application/"
          asset="hog_truck.png"
          scale={0.3}
          x={50}
          y={21}
          class="animate-truckMoving"
        >
          <Asset
            routeId="/_authed/application/"
            asset="truck_wheel.png"
            scale={0.3}
            class="top-[unset] right-[34.2%] bottom-[2.5%] left-[unset] z-1 origin-center animate-truckWheelSpin [--tx:0]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="truck_wheel.png"
            scale={0.3}
            class="top-[unset] bottom-[2.5%] left-[2%] z-1 origin-center rotate-45 animate-truckWheelSpin delay-75 [--tx:0]"
          />
          <SpeakCaret for="requirements" />
        </Asset>
        <Asset routeId="/_authed/application/" asset="c_asset_normal.png" scale={0.8} x={65} y={28} />
      </div>

      <div data-scaffold class="relative z-0">
        <Asset routeId="/_authed/application/" asset="c_asset_normal.png" scale={0.9} x={30} y={30} />
        <Asset routeId="/_authed/application/" asset="c_asset_normal.png" scale={0.9} x={37.5} y={30} />
        <Asset
          routeId="/_authed/application/"
          asset="c_asset_ladder.png"
          scale={0.9}
          x={33}
          y={32}
          class="origin-center [--skx:-6deg]"
        />
        <Asset routeId="/_authed/application/" asset="hog_drill.png" scale={0.3} x={31} y={13} class="aw-hog-flip">
          <SpeakCaret for="role" />
        </Asset>
      </div>

      <div
        data-interactive
        class="transform-3d"
        style={{ 'z-index': depthOrder(player.floorPosition().y, currentFloor()) }}
      >
        <InteractiveNode.Root id="door">
          <InteractiveNode.Preload.Route route="main" />
          <InteractiveNode.Marker.Root {...STOP_POS.door} pip={!classic()}>
            <Show
              when={classic()}
              fallback={<InteractiveNode.Marker.Pip {...STOP_POS.door} label="Go back" preferNearest goTo="main" />}
            >
              <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
            </Show>
          </InteractiveNode.Marker.Root>
        </InteractiveNode.Root>

        {/* 1. Do-Not-Cross Hog — Things We Care About */}
        <InteractiveNode.Root id="hog-values">
          <StopMarker id="values" title="Things We Care About" align="start" />
          <ApplicationDialog section="content-section-1" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 2. Drill Hog — Who We're Looking For & What You'll Do */}
        <InteractiveNode.Root id="hog-role">
          <StopMarker id="role" title="Who We're Looking For &amp; What You'll Do" align="center" />
          <ApplicationDialog section="content-section-2" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 3. Truck Hog — Requirements */}
        <InteractiveNode.Root id="hog-requirements">
          <StopMarker id="requirements" title="Requirements" align="center" />
          <ApplicationDialog section="content-section-4" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 4. Noting Hog — Nice to Have & Full Spec */}
        <InteractiveNode.Root id="hog-nice-to-have">
          <StopMarker id="nice" title="Nice to Have &amp; Full Spec" align="end" />
          <ApplicationDialog section="content-section-5" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        <InteractiveNode.Root id="walkthrough-scorecard">
          <InteractiveNode.Dialog class="aw-scorecard-frame gap-0">
            <Scorecard />
          </InteractiveNode.Dialog>
        </InteractiveNode.Root>

        <Scene.Players />

        <div
          class="asset aw-avatar-caret-anchor"
          data-x={walkthrough.avatarX()}
          data-y={player.floorPosition().y - 40}
          data-width={300}
          data-height={1}
        >
          <SpeakCaret for="me" />
        </div>
      </div>

      <div data-bottom-hogs class="relative z-0" style={{ 'z-index': depthOrder(notingFoot, currentFloor()) }}>
        <Asset routeId="/_authed/application/" asset="hog_noting.png" scale={0.55} x={74} y={25}>
          <SpeakCaret for="nice" />
        </Asset>
      </div>
      {import.meta.env.DEV && <FloorOverlay />}
    </Scene.Elements>
  )
}

function ApplicationDialog(props: { section: JobApplicationSectionId; onClose: () => void }) {
  return (
    <InteractiveNode.Dialog class="gap-0">
      <PosthogJobApplication activeSection={props.section} onClose={props.onClose} />
    </InteractiveNode.Dialog>
  )
}

function StopMarker(props: { id: StopId; title: string; align: 'start' | 'center' | 'end' }) {
  const walkthrough = useWalkthrough()
  const info = stopsById[props.id]
  const point = STOP_POS[props.id]
  const open = () => void walkthrough.openStop(props.id)
  return (
    <>
      <InteractiveNode.Marker.Root {...point} pip={!classic()}>
        <Show
          when={classic()}
          fallback={
            <InteractiveNode.Marker.Pip
              {...point}
              label={info.marker}
              preferNearest
              visited={walkthrough.visited().has(props.id)}
              onInteract={open}
            />
          }
        >
          <InteractiveNode.Marker.Pill preferNearest label={info.marker} onInteract={open} />
        </Show>
      </InteractiveNode.Marker.Root>
      <Show when={classic()}>
        <InteractiveNode.Popover
          anchorX={point.x}
          anchorY={POPOVER_Y}
          positionerProps={{ side: 'top', align: props.align, class: 'max-w-96' }}
        >
          <PopoverHeader>
            <PopoverTitle>{props.title}</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>{info.teaser}</PopoverDescription>
        </InteractiveNode.Popover>
      </Show>
    </>
  )
}

function FloorOverlay() {
  const { player, gameState } = useGlobalState()
  const nodes = gameState.scene('application').nodes.list
  const box = (r: Rect) => ({
    left: `${r.x1}%`,
    top: `${r.y1}%`,
    width: `${r.x2 - r.x1}%`,
    height: `${r.y2 - r.y1}%`,
  })
  const foot = () => {
    const { x, y } = player.floorPosition()
    const { halfW, halfH } = currentFloor().playerFoot
    return box({ x1: x - halfW, x2: x + halfW, y1: y - halfH, y2: y + halfH })
  }
  return (
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-(--z-marker) font-mono text-[10px]"
      style={{ translate: 'var(--scene-tx, 0px) 0' }}
    >
      <Show when={sceneSettings().showColliders}>
        <div
          class="absolute inset-x-0 border-y border-red-500/50 bg-red-500/10"
          style={{ top: `${currentFloor().top}%`, bottom: `${100 - currentFloor().bottom}%` }}
        />
        <For each={currentFloor().colliders}>
          {({ id, rect }) => (
            <div class="absolute text-red-500 outline outline-red-500 outline-dashed" style={box(rect)}>
              {id}
            </div>
          )}
        </For>
        <div class="absolute outline outline-green-500" style={foot()} />
      </Show>
      <Show when={sceneSettings().showPoints}>
        <For each={['door', 'hog-values', 'hog-role', 'hog-requirements', 'hog-nice-to-have']}>
          {(id) => (
            <div class="absolute text-blue-500 outline outline-blue-500" style={box(nodes.get(id)!.hitbox)}>
              {id}
              <span class="absolute top-1/2 left-1/2 -translate-1/2 text-lg">+</span>
            </div>
          )}
        </For>
      </Show>
    </div>
  )
}
