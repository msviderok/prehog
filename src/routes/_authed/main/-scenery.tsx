import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { useInteractiveNode } from '../-components/interactive-layer/context'
import { encounterPrefs } from '../-components/encounter-ui/encounterPrefs'
import { MarqueeSign } from '../-components/encounter-ui/MarqueeSign'
import { useGlobalState } from '../-components/GlobalStateContext'
import type { EncounterElement } from '../-components/scene-geometry'
import type { BehaviourRegistry, EncounterRegistry } from '../-components/sceneRegistry'
import { DancePartyController, isDancePartyActive, toggleDanceParty } from './-DanceParty'
import { DrawboardDialog, DrawboardWallOverlay } from './-DrawboardDialog'
import { WardrobeDialog } from './-WardrobeDialog'

const routeId = '/_authed/main/'
const portrait = (asset: string, x: number, y: number, size: number) =>
  ({
    routeId,
    asset,
    crop: { x, y, size },
  }) as const

const mute = {
  key: 'Escape',
  label: "Don't show me this tip again",
  onInteract: encounterPrefs.hideTips,
} satisfies InteractiveNode.Choice

function WardrobeEncounter(props: { point: EncounterElement; second?: boolean }) {
  const { interaction } = useGlobalState()
  const choices: InteractiveNode.Choice[] = [
    {
      key: 'E',
      label: 'Try stuff on',
      onInteract: () => interaction.start({ type: 'marker-enter', nodeId: props.point.id, isDrama: false }),
    },
    {
      key: 'Q',
      get label() {
        return encounterPrefs.closet() ? 'Say it properly' : 'Say it in American'
      },
      onInteract: encounterPrefs.toggleCloset,
    },
    mute,
    {
      key: 'Shift+[KeyE]',
      label: 'Try stuff on dramatically',
      hidden: true,
      onInteract: () => interaction.start({ type: 'marker-enter', nodeId: props.point.id, isDrama: true }),
    },
  ]
  const line = () => {
    if (props.second) {
      return encounterPrefs.closet() ? (
        <>
          Still a <i>closet</i>, huh? Fine. Free of charge.
        </>
      ) : (
        'Same deal: change clothes, free of charge.'
      )
    }
    return encounterPrefs.closet() ? (
      <>
        A <i>closet</i>, then. Freedom fits. Free of charge!
      </>
    ) : (
      'Free of charge! Would you like help?'
    )
  }
  const placard = () => {
    if (props.second) return encounterPrefs.closet() ? ['STILL A', 'CLOSET'] : ['STILL', 'FREE →']
    return encounterPrefs.closet() ? ['FREEDOM', 'OUTFITS →'] : ['FREE', 'OUTFITS →']
  }
  return (
    <InteractiveNode.Root id={props.point.id}>
      <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_idle.png" />
      <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_walk.png" />
      <InteractiveNode.Marker.Root {...props.point} />
      <InteractiveNode.Helper
        kind="placard"
        head={props.second ? 'Another wardrobe!' : "It looks like you're trying to change clothes."}
        line={line()}
        placard={placard()}
        chalk={props.second ? ['Wardrobe №2.', 'Same deal.'] : ['Wardrobe: change clothes,', 'free of charge!']}
        pict="hanger"
        choices={choices}
      />
      <InteractiveNode.Dialog class="gap-0 p-5">
        <WardrobeDialog />
      </InteractiveNode.Dialog>
    </InteractiveNode.Root>
  )
}

export const SIGN_BOXES = {
  experience: { inset: 0 },
  application: { left: '15%', top: '1%', width: '70%' },
  personal: { left: '18%', top: '1%', width: '64%' },
  wardrobe: { left: '10%', top: '4%', width: '80%' },
  wardrobe2: { left: '10%', top: '4%', width: '80%' },
  drawboard: { left: '22%', top: '2%', width: '70%' },
  exit: { left: '50%', top: '50%', width: '220px', transform: 'translate(-50%, calc(-100% - var(--exit-lift)))' },
} as const

function ExitSign() {
  const { node } = useInteractiveNode()
  const { gameState } = useGlobalState()
  const { playerHeight, worldUnitY } = gameState.scene('main').static
  return (
    <MarqueeSign
      kind="exit"
      active={node.collided()}
      box={{ ...SIGN_BOXES.exit, '--exit-lift': `${playerHeight * 1.6 * worldUnitY}px` }}
    />
  )
}

export const encounters = {
  intro: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk portrait={portrait('experience.png', 20, 20, 230)} name="Hawg">
        Hey there, welcome! I'm Hawg. Want a tour of this place, or do you wanna wander on your own?
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  experience: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="tour" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk
        portrait={portrait('main.png', 722, 318, 190)}
        name="Shopkeeper"
        sub="Experience"
        choices={[{ key: 'E', label: 'Step inside', goTo: 'tour' }]}
      >
        Here you can take a{' '}
        <InteractiveNode.Term label="walkthrour">
          It's <i>walkthrough</i> + <i>tour</i>, get it? You get it, right?..
        </InteractiveNode.Term>{' '}
        of my professional experience.
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  wardrobe: (point) => <WardrobeEncounter point={point} />,
  wardrobe2: (point) => <WardrobeEncounter point={point} second />,
  pet: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk portrait={portrait('pet.png', 20, 10, 230)} name="Personal Projects">
        This should list all of my (a single one lol) personal projects to show off.
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  application: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="application" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk
        portrait={portrait('application.png', 510, 280, 200)}
        name="Clerk"
        sub="My Job Application for PostHog"
        choices={[{ key: 'E', label: 'Read it', goTo: 'application' }]}
      >
        This is my job application for the PostHog Product Engineer position.
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  drawboard: (point) => {
    const { interaction } = useGlobalState()
    return (
      <InteractiveNode.Root id={point.id}>
        <InteractiveNode.Marker.Root {...point} />
        <InteractiveNode.Helper
          kind="painter"
          head="It looks like you're trying to make art."
          line="Local-only graffiti wall. Stays in your browser."
          placard={['DRAW', 'HERE ✎']}
          chalk={['Graffiti wall.', 'Stays in your browser.']}
          pict="spray"
          choices={[
            {
              key: 'E',
              label: 'Grab a spray can',
              onInteract: () => interaction.start({ type: 'marker-enter', nodeId: point.id, isDrama: false }),
            },
            mute,
          ]}
        />
        <InteractiveNode.Dialog class="gap-0 p-5">
          <DrawboardDialog />
        </InteractiveNode.Dialog>
      </InteractiveNode.Root>
    )
  },
  personal: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="personal" />
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk
        portrait={portrait('personal.png', 380, 260, 200)}
        name="Barista"
        sub="Personal Stuff"
        choices={[{ key: 'E', label: 'Grab a seat', goTo: 'personal' }]}
      >
        Here you can get to know me better.
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  temp1: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk portrait={portrait('temp1_with_table.png', 12, 10, 200)} name="???">
        hey, yo
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  temp2: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Marker.Root {...point} />
      <InteractiveNode.Talk
        portrait={portrait('temp2.png', 50, 20, 240)}
        name="DJ Hog"
        sub="Dance Party"
        choices={[
          {
            key: 'E',
            get label() {
              return isDancePartyActive() ? 'Kill the music' : 'Drop the beat'
            },
            onInteract: toggleDanceParty,
          },
        ]}
      >
        Blinking spotlights, a 120 BPM synth beat and Houdini confetti.
      </InteractiveNode.Talk>
      <DancePartyController />
    </InteractiveNode.Root>
  ),
  'last-door': (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Marker.Root {...point}>
        <ExitSign />
      </InteractiveNode.Marker.Root>
      <InteractiveNode.Helper
        kind="teacher"
        title="Last door"
        head="It looks like you're trying to leave."
        line="This is the end, my friend. You can proceed with your life."
        placard={['THE', 'END']}
        chalk={['This is the end, my friend.', 'You can proceed with your life.']}
        pict="door"
        choices={[mute]}
      />
    </InteractiveNode.Root>
  ),
} satisfies EncounterRegistry

export const behaviours = {
  experience: { encounter: 'intro' },
  intro: { encounter: 'experience', highlight: false },
  sign: {
    encounter: 'experience',
    highlight: false,
    class: (_element, active) =>
      cn(
        // Transition only the tilt and stretch: transform also carries the camera X and depth Z,
        // which must never animate (the sign would trail the camera and pass behind the backdrop).
        'group origin-bottom transition-[--rx,--sy] [--pp:500px] [--tz:100px] [&>img]:opacity-0',
        active ? '[--sy:1.3]' : '[--rx:30deg]',
      ),
    parts: (props) => <MarqueeSign kind="cx1" active={props.active} box={SIGN_BOXES.experience} />,
  },
  building_3: {
    encounter: 'wardrobe',
    highlight: false,
    parts: (props) => <MarqueeSign kind="wardrobe" tone="purple" active={props.active} box={SIGN_BOXES.wardrobe} />,
  },
  pet: { encounter: 'pet' },
  application: {
    encounter: 'application',
    highlight: false,
    parts: (props) => <MarqueeSign kind="application" active={props.active} box={SIGN_BOXES.application} />,
  },
  building_5: {
    encounter: 'wardrobe2',
    highlight: false,
    parts: (props) => <MarqueeSign kind="wardrobe" tone="blue" active={props.active} box={SIGN_BOXES.wardrobe2} />,
  },
  building_1: {
    encounter: 'drawboard',
    highlight: false,
    parts: (props) => (
      <>
        <DrawboardWallOverlay />
        <MarqueeSign kind="drawboard" active={props.active} box={SIGN_BOXES.drawboard} />
      </>
    ),
  },
  personal: {
    encounter: 'personal',
    highlight: false,
    parts: (props) => <MarqueeSign kind="cafe" active={props.active} box={SIGN_BOXES.personal} />,
  },
  temp1_with_table: { encounter: 'temp1' },
  temp2: { encounter: 'temp2' },
} satisfies BehaviourRegistry
