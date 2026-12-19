import { Prose } from '@/components/Prose'
import { PopoverDescription, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { useGlobalState } from '../-components/GlobalStateContext'
import { DancePartyController, isDancePartyActive, toggleDanceParty } from './-DanceParty'
import { DrawboardDialog, DrawboardWallOverlay } from './-DrawboardDialog'
import { WardrobeDialog } from './-WardrobeDialog'

import type { BehaviourRegistry, EncounterRegistry } from '../-components/sceneRegistry'

export const encounters = {
  intro: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point} />

        <InteractiveNode.Popover
          anchorX={point.x + 4}
          anchorY={point.y - 44}
          positionerProps={{ side: 'top', align: 'end' }}
        >
          <PopoverHeader>
            <PopoverTitle>Hawg</PopoverTitle>
            <Separator />
          </PopoverHeader>
          <PopoverDescription>
            <Prose>
              <p>Hey there, welcome! I'm Hawg.</p>
              <p>Would you like me to give you a tour of this place or do you wanna wander on your own?</p>
            </Prose>
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  experience: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Preload.Route route="tour" />

        <InteractiveNode.Marker.Root {...point}>
          <InteractiveNode.Marker.Pill goTo="tour" label="Explore" offsetX={0.1} offsetY={-43} />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover
          anchorX={point.x + 5.6}
          anchorY={point.y - 14}
          positionerProps={{ side: 'bottom', align: 'center' }}
        >
          <PopoverHeader>
            <PopoverTitle>Experience</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            <span>Here you can take a </span>
            <InteractiveNode.InfoTooltip trigger="walkthrour">
              <p>
                It's <span class="italic underline">walkthrough</span> + <span class="italic underline">tour</span>, get
                it? You get it, right?..
              </p>
            </InteractiveNode.InfoTooltip>{' '}
            <span>of my professional experience.</span>
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  wardrobe: (point) => {
    const { interaction } = useGlobalState()
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_idle.png" />
        <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_walk.png" />

        <InteractiveNode.Marker.Root {...point}>
          <InteractiveNode.Marker.Pill
            offsetY={-30}
            offsetX={-1.5}
            label="Explore"
            hotkey="E"
            onInteract={() => interaction.start({ type: 'marker-enter', nodeId: point.id, isDrama: false })}
          />
          <InteractiveNode.Marker.Pill
            offsetY={-30}
            offsetX={1.5}
            label={
              <p>
                Explore <span class="font-light italic">Dramatically</span>
              </p>
            }
            hotkey="Shift+[KeyE]"
            onInteract={() => interaction.start({ type: 'marker-enter', nodeId: point.id, isDrama: true })}
          />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover
          anchorX={point.x + 0.5}
          anchorY={point.y - 60}
          positionerProps={{ side: 'top', align: 'center' }}
        >
          <PopoverHeader>
            <PopoverTitle>Wardrobe</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>You can change your clothes here – free of charge!</PopoverDescription>
        </InteractiveNode.Popover>

        <InteractiveNode.Dialog class="gap-0 p-5">
          <WardrobeDialog />
        </InteractiveNode.Dialog>
      </InteractiveNode.Root>
    )
  },
  pet: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point} />

        <InteractiveNode.Popover
          anchorX={point.x + 2.6}
          anchorY={point.y - 41}
          positionerProps={{ side: 'top', align: 'end' }}
        >
          <PopoverHeader>
            <PopoverTitle>Personal Projects</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            d This should list all of my (a single one lol) personal projects to show-off.
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  application: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Preload.Route route="application" />

        <InteractiveNode.Marker.Root {...point}>
          <InteractiveNode.Marker.Pill offsetX={5.5} offsetY={-22.2} label="Explore" goTo="application" />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover
          anchorX={point.x + 7}
          anchorY={point.y - 14}
          positionerProps={{ side: 'bottom', align: 'end' }}
        >
          <PopoverHeader>
            <PopoverTitle>My Job Application for PostHog</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>This is my job application for the Posthog Product engineer position.</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  wardrobe2: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point} />

        <InteractiveNode.Popover anchorX={point.x - 5} anchorY={point.y - 48} positionerProps={{}}>
          <PopoverHeader>
            <PopoverTitle>Wardrobe</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>You can change your clothes here – free of charge!</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  drawboard: (point) => {
    const { interaction } = useGlobalState()
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point}>
          <InteractiveNode.Marker.Pill
            label="Draw"
            onInteract={() => interaction.start({ type: 'marker-enter', nodeId: point.id, isDrama: false })}
          />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover anchorX={point.x} anchorY={point.y - 48} positionerProps={{}}>
          <PopoverHeader>
            <PopoverTitle>Drawboard</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            Local-only graffiti wall — sketch with PostHog inks (stays in your browser to keep things PG).
          </PopoverDescription>
        </InteractiveNode.Popover>

        <InteractiveNode.Dialog class="gap-0 p-5">
          <DrawboardDialog />
        </InteractiveNode.Dialog>
      </InteractiveNode.Root>
    )
  },
  personal: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Preload.Route route="personal" />

        <InteractiveNode.Marker.Root {...point}>
          <InteractiveNode.Marker.Pill goTo="personal" label="Explore" />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover
          anchorX={point.x + 5.2}
          anchorY={point.y - 46}
          positionerProps={{ side: 'right', align: 'end' }}
        >
          <PopoverHeader>
            <PopoverTitle>Personal Stuff</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>Here you can get to know me better.</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  temp1: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point} />

        <InteractiveNode.Popover
          anchorX={point.x + 0.4}
          anchorY={point.y - 35.42}
          positionerProps={{ side: 'left', align: 'end' }}
        >
          <span>hey, yo</span>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
  temp2: (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point}>
          <InteractiveNode.Marker.Pill
            label={isDancePartyActive() ? 'Stop Party' : 'Start Party'}
            onInteract={toggleDanceParty}
          />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover
          anchorX={point.x + 1.3}
          anchorY={point.y - 48}
          positionerProps={{ side: 'left', align: 'end' }}
        >
          <PopoverHeader>
            <PopoverTitle>DJ Hog — Dance Party</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            Toggle blinking spotlights, a 120 BPM synth beat, and CSS Paint API (Houdini) confetti on or off.
          </PopoverDescription>
        </InteractiveNode.Popover>

        <DancePartyController />
      </InteractiveNode.Root>
    )
  },
  'last-door': (point) => {
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point} />

        <InteractiveNode.Popover anchorX={point.x} anchorY={point.y - 48} positionerProps={{}}>
          <PopoverHeader>
            <PopoverTitle>This is the end, my friend.</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>You can proceed with your life</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
    )
  },
} satisfies EncounterRegistry

export const behaviours = {
  experience: { encounter: 'intro' },
  intro: { encounter: 'experience' },
  sign: {
    encounter: 'experience',
    highlight: false,
    class: (_element, active) =>
      cn(
        // Transition only the tilt and stretch: transform also carries the camera X and depth Z,
        // which must never animate (the sign would trail the camera and pass behind the backdrop).
        'group origin-bottom transition-[--rx,--sy] [--pp:500px] [--tz:100px]',
        active ? '[--sy:1.3] after:bg-black' : '[--rx:30deg]',
      ),
    parts: (props) => (
      <span
        class={cn(
          'overlay z-1 flex game-transform items-center justify-center text-[70px] tracking-[0.15em] comic transition-[--sy]',
          props.active &&
            'animate-blink-neon-sign text-ph-mustard-yellow drop-shadow-[0_0_12px_var(--ph-mustard-yellow)] [--sy:0.8] comic-shadow-black',
        )}
      >
        Experience
      </span>
    ),
  },
  building_3: { encounter: 'wardrobe' },
  pet: { encounter: 'pet' },
  application: { encounter: 'application' },
  building_5: { encounter: 'wardrobe2' },
  building_1: { encounter: 'drawboard', parts: DrawboardWallOverlay },
  personal: { encounter: 'personal' },
  temp1_with_table: { encounter: 'temp1' },
  temp2: { encounter: 'temp2' },
} satisfies BehaviourRegistry
