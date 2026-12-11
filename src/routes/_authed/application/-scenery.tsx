import { PopoverDescription, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Asset } from '@/routes/_authed/-components/Asset'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { PosthogJobApplication, type JobApplicationSectionId } from './-PosthogJobApplication'
import { Scorecard } from './-walkthrough/Scorecard'
import { SpeakCaret } from './-walkthrough/SpeakCaret'
import { stopsById, useWalkthrough } from './-walkthrough/store'

const MARKER_Y = 72
const POPOVER_Y = 52

export function Scenery() {
  const { interaction } = useGlobalState()

  const walkthrough = useWalkthrough()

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
          <SpeakCaret for="do" />
        </Asset>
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
              preferNearest
              label={stopsById.values.marker}
              onInteract={() => void walkthrough.openStop('values')}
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
            <PopoverDescription>{stopsById.values.teaser}</PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-1" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 2. Drill Hog — Who We're Looking For & What You'll Do */}
        <InteractiveNode.Root id="hog-role">
          <InteractiveNode.Marker.Root x={38} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              preferNearest
              label={stopsById.who.marker}
              onInteract={() => void walkthrough.openStop('who')}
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
            <PopoverDescription>{stopsById.who.teaser}</PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-2" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        <InteractiveNode.Root id="hog-do">
          <InteractiveNode.Marker.Root x={30} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              preferNearest
              label={stopsById.do.marker}
              onInteract={() => void walkthrough.openStop('do')}
            />
          </InteractiveNode.Marker.Root>
          <InteractiveNode.Popover
            anchorX={30}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'center', class: 'max-w-96' }}
          >
            <PopoverHeader>
              <PopoverTitle>What You&apos;ll Be Doing</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>{stopsById.do.teaser}</PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-3" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 3. Truck Hog — Requirements */}
        <InteractiveNode.Root id="hog-requirements">
          <InteractiveNode.Marker.Root x={58} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              preferNearest
              label={stopsById.requirements.marker}
              onInteract={() => void walkthrough.openStop('requirements')}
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
            <PopoverDescription>{stopsById.requirements.teaser}</PopoverDescription>
          </InteractiveNode.Popover>
          <ApplicationDialog section="content-section-4" onClose={() => interaction.finish()} />
        </InteractiveNode.Root>

        {/* 4. Noting Hog — Nice to Have & Full Spec */}
        <InteractiveNode.Root id="hog-nice-to-have">
          <InteractiveNode.Marker.Root x={78} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill
              preferNearest
              label={stopsById.nice.marker}
              onInteract={() => void walkthrough.openStop('nice')}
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
            <PopoverDescription>{stopsById.nice.teaser}</PopoverDescription>
          </InteractiveNode.Popover>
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
          data-y={34}
          data-width={300}
          data-height={1}
        >
          <SpeakCaret for="me" />
        </div>
      </div>

      <div data-bottom-hogs class="relative z-0">
        <Asset routeId="/_authed/application/" asset="hog_drill.png" scale={0.55} x={30} y={68}>
          <SpeakCaret for="who" />
        </Asset>
        <Asset routeId="/_authed/application/" asset="hog_noting.png" scale={0.55} x={74} y={25}>
          <SpeakCaret for="nice" />
        </Asset>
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
