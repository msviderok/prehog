import { PopoverDescription, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Asset } from '@/routes/_authed/-components/Asset'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { PosthogJobApplication, type JobApplicationSectionId } from './-PosthogJobApplication'

const MARKER_Y = 72
const POPOVER_Y = 52

export function Scenery() {
  const { interaction } = useGlobalState()

  const openSectionDialog = (nodeId: string) => {
    interaction.start({
      type: 'dialog',
      nodeId,
      onStart: () => {},
      onFinish: () => {},
    })
  }

  return (
    <Scene.Elements>
      <Asset
        data-bg-town
        routeId="/_authed/application/"
        asset="bg_town.png"
        scale={1}
        height={420}
        class="after:bg-repeat-x after:bg-size-[40%] w-full opacity-80 hue-rotate-230 blur-[0.7px]"
      />

      <div data-scaffold class="game-transform relative opacity-80 scale-y-130">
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
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={10}
            y={25}
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={25}
            y={25}
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={40}
            y={25}
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={55}
            y={25}
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={70}
            y={25}
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={85}
            y={25}
            class="after:bg-repeat-x after:bg-auto! after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
          <Asset
            routeId="/_authed/application/"
            asset="pilar.png"
            x={100}
            y={25}
            class="after:bg-repeat-x after:bg-auto after:origin-center origin-center after:w-[150%] [--rz:-90deg]"
          />
        </div>

        <Asset
          data-pillars-horizontal
          routeId="/_authed/application/"
          asset="pilar.png"
          scale={1}
          x={-5}
          y={1}
          class="after:bg-repeat-x after:bg-auto w-[120%]"
        />

        <Asset
          data-pillars-horizontal
          routeId="/_authed/application/"
          asset="pilar.png"
          scale={1}
          x={-10}
          y={-2}
          class="after:bg-repeat-x after:bg-auto w-[120%]"
        />
      </div>

      <Asset
        data-ladder
        routeId="/_authed/application/"
        asset="c_asset_ladder.png"
        scale={0.9}
        x={85}
        y={18}
        class="origin-center [--skx:2deg] z-0"
      />

      <div data-truck-hog class="relative z-0">
        <Asset routeId="/_authed/application/" asset="hog_donotcross.png" scale={0.5} x={0} y={20} />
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
            class="bottom-[2.5%] right-[34.2%] top-[unset] left-[unset] origin-center animate-truckWheelSpin [--tx:0] z-1"
          />
          <Asset
            routeId="/_authed/application/"
            asset="truck_wheel.png"
            scale={0.3}
            class="bottom-[2.5%] left-[2%] delay-75 rotate-45 top-[unset] origin-center animate-truckWheelSpin [--tx:0] z-1"
          />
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
      </div>

      <div data-interactive class="transform-3d">
        <InteractiveNode.Root id="door">
          <InteractiveNode.Preload.Route route="main" />
          <InteractiveNode.Marker.Root x={10} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
          </InteractiveNode.Marker.Root>
        </InteractiveNode.Root>

        {/* 1. Do-Not-Cross Hog — Things We Care About */}
        <InteractiveNode.Root id="hog-values">
          <InteractiveNode.Marker.Root x={22} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              label="Read values"
              onInteract={() => openSectionDialog('hog-values')}
            />
          </InteractiveNode.Marker.Root>
          <InteractiveNode.Popover
            anchorX={22}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'start', class: 'max-w-96' }}
          >
            <PopoverHeader>
              <PopoverTitle>Things We Care About</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              Transparency, autonomy, shipping fast, time for building, and being weird.
            </PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-1" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 2. Drill Hog — Who We're Looking For & What You'll Do */}
        <InteractiveNode.Root id="hog-role">
          <InteractiveNode.Marker.Root x={38} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              label="Explore role"
              onInteract={() => openSectionDialog('hog-role')}
            />
          </InteractiveNode.Marker.Root>
          <InteractiveNode.Popover
            anchorX={38}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'center', class: 'max-w-96' }}
          >
            <PopoverHeader>
              <PopoverTitle>Who We&apos;re Looking For &amp; What You&apos;ll Do</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              Enthusiastic drivers, end-to-end ownership, talking to users, Support Hero, and writing docs.
            </PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-2" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 3. Truck Hog — Requirements */}
        <InteractiveNode.Root id="hog-requirements">
          <InteractiveNode.Marker.Root x={58} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              label="Check requirements"
              onInteract={() => openSectionDialog('hog-requirements')}
            />
          </InteractiveNode.Marker.Root>
          <InteractiveNode.Popover
            anchorX={58}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'center', class: 'max-w-96' }}
          >
            <PopoverHeader>
              <PopoverTitle>Requirements</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              Built things agents actually use, full-stack experience, 0 to 1 execution, and strong writing.
            </PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-4" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 4. Noting Hog — Nice to Have & Full Spec */}
        <InteractiveNode.Root id="hog-nice-to-have">
          <InteractiveNode.Marker.Root x={78} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              label="Open full spec"
              onInteract={() => openSectionDialog('hog-nice-to-have')}
            />
          </InteractiveNode.Marker.Root>
          <InteractiveNode.Popover
            anchorX={78}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'end', class: 'max-w-96' }}
          >
            <PopoverHeader>
              <PopoverTitle>Nice to Have &amp; Full Spec</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              High-growth SaaS, TypeScript/React/Solid depth, AI-native products, plus the full job spec.
            </PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-5" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        <Scene.Players />
      </div>

      <div data-bottom-hogs class="relative z-0">
        <Asset routeId="/_authed/application/" asset="hog_drill.png" scale={0.55} x={30} y={68} />
        <Asset routeId="/_authed/application/" asset="hog_noting.png" scale={0.55} x={74} y={25} />
      </div>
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
