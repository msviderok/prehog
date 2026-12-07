import { Prose } from '@/components/Prose'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { DialogClose, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PopoverDescription, PopoverFooter, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { For } from 'solid-js'

const MARKER_Y = 91

interface Station {
  id: string
  x: number
  title: string
  description: string
  slots: { title: string; prompt: string }[]
}

const STATIONS: Station[] = [
  {
    id: 'education',
    x: 28,
    title: 'Education & Roots',
    description: 'University, self-taught learning, languages, and places.',
    slots: [
      { title: 'University', prompt: '[Author copy] Add the school, program, and a detail worth sharing.' },
      { title: 'Self-taught path', prompt: '[Author copy] Add what you learned on your own and how you got started.' },
      { title: 'Languages & location', prompt: '[Author copy] Add the languages and places you want to share.' },
    ],
  },
  {
    id: 'hobbies',
    x: 54,
    title: 'Hobbies & Off-Screen',
    description: 'Interests and activities outside coding.',
    slots: [
      { title: 'Hobby 1', prompt: '[Author copy] Name a hobby and describe what keeps you coming back.' },
      { title: 'Hobby 2', prompt: '[Author copy] Name another hobby and add a favorite moment or detail.' },
    ],
  },
  {
    id: 'music',
    x: 80,
    title: 'Band, Music & Drums',
    description: 'Band videos, tracks, and drum footage.',
    slots: [
      { title: 'Band videos', prompt: '[Author media] Add a band video embed and a caption.' },
      { title: 'Tracks', prompt: '[Author media] Add a track embed with its title and credits.' },
      { title: 'Drum footage', prompt: '[Author media] Add a drum clip embed and a caption.' },
    ],
  },
]

export function Scenery() {
  return (
    <Scene.Elements>
      <div class="pointer-events-none absolute inset-0 z-0">
        <h1 class="absolute top-10 left-20 translate-x-(--scene-tx) font-display text-[6rem] leading-none font-bold text-ph-light-beige">
          About Me
        </h1>
        <For each={STATIONS}>
          {(station) => (
            <div
              class="absolute top-[56%] translate-x-(--scene-tx) font-display text-4xl font-bold text-ph-light-beige"
              style={{ left: `${station.x}%` }}
            >
              <span class="block -translate-x-1/2 whitespace-nowrap">{station.title}</span>
            </div>
          )}
        </For>
      </div>

      <InteractiveNode.Root id="door">
        <InteractiveNode.Preload.Route route="main" />
        <InteractiveNode.Marker.Root x={5} y={MARKER_Y}>
          <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
        </InteractiveNode.Marker.Root>
      </InteractiveNode.Root>

      <For each={STATIONS}>{(station) => <PersonalStation station={station} />}</For>

      <Scene.Players />
    </Scene.Elements>
  )
}

function PersonalStation(props: { station: Station }) {
  const { interaction, popover } = useGlobalState()
  const station = props.station

  const open = () => {
    interaction.start({ type: 'dialog', nodeId: station.id, onStart: () => {}, onFinish: () => {} })
  }

  return (
    <InteractiveNode.Root id={station.id}>
      <InteractiveNode.Marker.Root x={station.x} y={MARKER_Y} />
      <InteractiveNode.Popover
        anchorX={station.x}
        anchorY={MARKER_Y - 18}
        positionerProps={{ side: 'top', align: 'center', class: 'max-w-100' }}
      >
        <PopoverHeader>
          <PopoverTitle>{station.title}</PopoverTitle>
        </PopoverHeader>
        <PopoverDescription class="font-sans">{station.description}</PopoverDescription>
        <PopoverFooter>
          <KeycapButton.Container>
            <KeycapButton.Keycap
              size="sm"
              hotkey="E"
              aria-label={`Open ${station.title}`}
              disabled={interaction.isActive() || popover.activeNodeId() !== station.id}
              onPress={open}
            />
            <KeycapButton.Label>Open notebook</KeycapButton.Label>
          </KeycapButton.Container>
        </PopoverFooter>
      </InteractiveNode.Popover>

      <InteractiveNode.Dialog class="gap-4 p-4 sm:p-6">
        <DialogHeader class="shrink-0 flex-wrap items-center gap-3">
          <DialogTitle class="font-display text-2xl font-bold sm:text-3xl">{station.title}</DialogTitle>
          <DialogClose
            render={(p) => (
              <KeycapButton.Keycap
                {...p}
                hotkey="Escape"
                aria-label="Close notebook"
                onPress={() => interaction.finish()}
              />
            )}
          />
        </DialogHeader>

        <div
          data-surface="notebook"
          class="min-h-0 overflow-y-auto overscroll-contain rounded-lg border-2 border-border bg-background p-4 text-foreground shadow-xs sm:p-5"
        >
          <div class="grid gap-3 sm:grid-cols-2">
            <For each={station.slots}>
              {(slot) => (
                <section
                  data-surface="paper"
                  class="rounded-base border-2 border-border bg-card p-4 text-card-foreground shadow-xs"
                >
                  <h3 class="mb-2 font-display text-xl font-bold">{slot.title}</h3>
                  <Prose scrollable={false}>
                    <p>{slot.prompt}</p>
                  </Prose>
                </section>
              )}
            </For>
          </div>
        </div>
      </InteractiveNode.Dialog>
    </InteractiveNode.Root>
  )
}
