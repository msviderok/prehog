import { guest } from '@/lib/guest'
import { signInPrompt } from '@/lib/signInPrompt'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { useInteractiveNode } from '../-components/interactive-layer/context'
import { encounterPrefs } from '../-components/encounter-ui/encounterPrefs'
import { ExperienceDoor } from '../-components/encounter-ui/ExperienceDoor'
import { ChalkText, PlacardText } from '../-components/encounter-ui/Helper'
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

const hideTip = (nodeId: string) =>
  ({
    key: 'Escape',
    label: "Don't show me this tip again",
    onInteract: () => encounterPrefs.hideTip(nodeId),
  }) satisfies InteractiveNode.Choice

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
    hideTip(props.point.id),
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
  return (
    <InteractiveNode.Root id={props.point.id}>
      <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_idle.png" />
      <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_walk.png" />
      <InteractiveNode.Marker.Root {...props.point} />
      <InteractiveNode.Helper
        piece={props.second ? 'helper_wardrobe2' : 'helper_wardrobe'}
        head={props.second ? 'Another wardrobe!' : "It looks like you're trying to change clothes."}
        line={line()}
        choices={choices}
      />
      <InteractiveNode.Dialog class="gap-0 p-5">
        <WardrobeDialog />
      </InteractiveNode.Dialog>
    </InteractiveNode.Root>
  )
}

export const SIGN_BOXES = {
  host: { inset: 0, width: '100%', height: '100%' },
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
      <InteractiveNode.Marker.Root {...point} locked={guest.playing()} />
    </InteractiveNode.Root>
  ),
  wardrobe: (point) => <WardrobeEncounter point={point} />,
  wardrobe2: (point) => <WardrobeEncounter point={point} second />,
  pet: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Marker.Root {...point} locked={guest.playing()} />
      <InteractiveNode.Talk
        portrait={portrait('pet.png', 20, 10, 230)}
        name="Personal Projects"
        choices={
          guest.playing()
            ? [{ key: 'E', label: 'Sign in to see them', onInteract: () => signInPrompt.open('pet') }]
            : undefined
        }
      >
        This should list all of my (a single one lol) personal projects to show off.
      </InteractiveNode.Talk>
    </InteractiveNode.Root>
  ),
  application: (point) => (
    <InteractiveNode.Root id={point.id}>
      <InteractiveNode.Preload.Route route="application" />
      <InteractiveNode.Marker.Root {...point} locked={guest.playing()} />
      <InteractiveNode.Talk
        portrait={portrait('application.png', 510, 280, 200)}
        name="Clerk"
        sub="My Job Application for PostHog"
        choices={[{ key: 'E', label: guest.playing() ? 'Sign in to read it' : 'Read it', goTo: 'application' }]}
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
          piece="helper_drawboard"
          head="It looks like you're trying to make art."
          line="Local-only graffiti wall. Stays in your browser."
          choices={[
            {
              key: 'E',
              label: 'Grab a spray can',
              onInteract: () => interaction.start({ type: 'marker-enter', nodeId: point.id, isDrama: false }),
            },
            hideTip(point.id),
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
      <InteractiveNode.Marker.Root {...point} locked={guest.playing()} />
      <InteractiveNode.Talk
        portrait={portrait('personal.png', 380, 260, 200)}
        name="Barista"
        sub="Personal Stuff"
        choices={[{ key: 'E', label: guest.playing() ? 'Sign in to grab a seat' : 'Grab a seat', goTo: 'personal' }]}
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
        piece="helper_last_door"
        head="It looks like you're trying to leave."
        line="This is the end, my friend. You can proceed with your life."
        choices={[hideTip(point.id)]}
      />
    </InteractiveNode.Root>
  ),
} satisfies EncounterRegistry

export const behaviours = {
  experience: { encounter: 'intro' },
  intro: {
    encounter: 'experience',
    highlight: false,
    parts: (props) => <ExperienceDoor active={props.active} />,
  },
  sign: {
    encounter: 'experience',
    highlight: false,
    class: () => 'after:opacity-0',
  },
  sign_wardrobe: {
    encounter: 'wardrobe',
    highlight: false,
    parts: (props) => <MarqueeSign kind="wardrobe" tone="purple" active={props.active} box={SIGN_BOXES.host} />,
  },
  sign_application: {
    encounter: 'application',
    highlight: false,
    parts: (props) => <MarqueeSign kind="application" active={props.active} box={SIGN_BOXES.host} />,
  },
  sign_wardrobe2: {
    encounter: 'wardrobe2',
    highlight: false,
    parts: (props) => <MarqueeSign kind="wardrobe" tone="blue" active={props.active} box={SIGN_BOXES.host} />,
  },
  sign_drawboard: {
    encounter: 'drawboard',
    highlight: false,
    parts: (props) => <MarqueeSign kind="drawboard" active={props.active} box={SIGN_BOXES.host} />,
  },
  sign_personal: {
    encounter: 'personal',
    highlight: false,
    parts: (props) => <MarqueeSign kind="cafe" active={props.active} box={SIGN_BOXES.host} />,
  },
  helper_wardrobe: {
    encounter: 'wardrobe',
    highlight: false,
    parts: () => <PlacardText lines={encounterPrefs.closet() ? ['FREEDOM', 'OUTFITS →'] : ['FREE', 'OUTFITS →']} />,
  },
  helper_wardrobe2: {
    encounter: 'wardrobe2',
    highlight: false,
    parts: () => <PlacardText lines={encounterPrefs.closet() ? ['STILL A', 'CLOSET →'] : ['STILL', 'FREE →']} />,
  },
  helper_drawboard: { encounter: 'drawboard', highlight: false },
  helper_last_door: {
    encounter: 'last-door',
    highlight: false,
    parts: () => <ChalkText lines={['The', 'end']} />,
  },
  building_3: { encounter: 'wardrobe', highlight: false },
  pet: { encounter: 'pet' },
  application: { encounter: 'application', highlight: false },
  building_5: { encounter: 'wardrobe2', highlight: false },
  building_1: {
    encounter: 'drawboard',
    highlight: false,
    parts: () => <DrawboardWallOverlay />,
  },
  personal: { encounter: 'personal', highlight: false },
  temp1_with_table: { encounter: 'temp1' },
  temp2: { encounter: 'temp2' },
} satisfies BehaviourRegistry
