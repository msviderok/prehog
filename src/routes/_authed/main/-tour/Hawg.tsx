import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { SCENE } from '@/lib/constants'
import { createSignal, For, onCleanup, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { HintView } from '../../-components/encounter-ui/Hint'
import { ON_THE_CURTAIN } from '../../-components/encounter-ui/Limelight'
import { Speech } from '../../-components/encounter-ui/Speech'
import { useStreetRect } from '../../-components/encounter-ui/useStreetRect'
import { useGlobalState } from '../../-components/GlobalStateContext'
import { registerEncounterSlot } from '../../-components/interactive-layer/context'
import * as InteractiveNode from '../../-components/interactive-layer'
import { introGuide } from '../../-components/introGuide'
import { zFor, type EncounterElement } from '../../-components/scene-geometry'
import { cast } from '../-cast'
import { useGuide, type Line } from './guide'
import { HawgPointer } from './HawgPointer'
import { MusicHog } from './MusicHog'
import './hawg.css'

const { width: W, height: H } = SCENE.main

/** On his marker he talks right away, see the guide. The hint is for whoever sent him off and stays there. */
export function HawgEncounter(props: { point: EncounterElement }) {
  return (
    <InteractiveNode.Root id={props.point.id}>
      <InteractiveNode.Marker.Root {...props.point} />
      <TalkToHawg />
    </InteractiveNode.Root>
  )
}
function TalkToHawg() {
  const guide = useGuide()
  return registerEncounterSlot('hint', () => (
    <Show when={introGuide.saved() && !guide.line()}>
      <Speech speaker={{ piece: cast.hawg.piece }}>
        <HintView choice={{ key: 'E', label: 'Talk to Hawg', onInteract: guide.ask }} />
      </Speech>
    </Show>
  ))
}

/** What he brings along: the light the two of you walk in, and his voice. */
export function HawgOnTheStreet() {
  const guide = useGuide()
  const { player } = useGlobalState()
  const keys = () => introGuide.active() && !player.hasMoved()
  return (
    <>
      <Halo x={guide.hawg()} y={0.74 * H} wide />
      <Halo x={(player.floorPosition().x * W) / 100} y={(player.floorPosition().y * H) / 100 - 120} />
      <Show when={keys()}>
        <div
          class="hawg-keys"
          data-surface="scenery"
          style={{
            transform: `translate3d(${(player.floorPosition().x * W) / 100}px, ${(player.floorPosition().y * H) / 100 - 290}px, ${zFor({ footY: 100, worldUnitY: H / 100 })}px)`,
          }}
          aria-hidden="true"
        >
          <For each={['W', 'A', 'S', 'D']}>{(key) => <kbd data-key={key}>{key}</kbd>}</For>
        </div>
      </Show>
      <MusicHog />
      <Voice />
    </>
  )
}

function Halo(props: { x: number; y: number; wide?: boolean }) {
  return (
    <div
      class="hawg-halo"
      data-on={introGuide.night() ? '' : undefined}
      data-wide={props.wide ? '' : undefined}
      style={{ transform: `translate3d(${Math.round(props.x)}px, ${Math.round(props.y)}px, ${ON_THE_CURTAIN}px)` }}
      aria-hidden="true"
    />
  )
}

/** Over the street like every other conversation, but it goes where he goes. */
function Voice() {
  const guide = useGuide()
  const { interaction } = useGlobalState()
  const { rect, anchor } = useStreetRect()
  const yielded = (line: Line) =>
    interaction.isActive() || (!line.asks && !!guide.visiting() && guide.visiting() !== 'intro')
  return (
    <>
      <span hidden ref={anchor} />
      <Show when={rect()}>
        {(rect) => (
          <Portal>
            <div
              data-encounter-ui
              data-surface="scenery"
              data-hawg-talk
              style={{
                left: `${rect().left}px`,
                top: `${rect().top}px`,
                width: `${rect().width}px`,
                height: `${rect().height}px`,
              }}
            >
              <HawgPointer />
              <Show when={guide.line()} keyed>
                {(line) => {
                  const shown = () => !yielded(line)
                  return (
                    <div classList={{ lit: shown() }} inert={!shown()}>
                      <Speech speaker={cast.hawg} walked={guide.walked()} hideOffscreen>
                        <Words line={line} />
                      </Speech>
                    </div>
                  )
                }}
              </Show>
            </div>
          </Portal>
        )}
      </Show>
    </>
  )
}

/** The answers are there right away: whoever has no time doesn't have to wait for the end of the sentence. */
function Words(props: { line: Line }) {
  const guide = useGuide()
  const { interaction } = useGlobalState()
  const { text, options, asks } = props.line
  const letters = [...text]
  const [count, setCount] = createSignal(matchMedia('(prefers-reduced-motion: reduce)').matches ? letters.length : 0)
  const start = performance.now()
  const typing = setInterval(() => {
    const said = Math.min(letters.length, Math.floor((performance.now() - start) / 16))
    if (setCount((count) => Math.max(count, said)) === letters.length) clearInterval(typing)
  }, 32)
  onCleanup(() => clearInterval(typing))
  // At a door the shop has the word, and the keys.
  const free = () => !guide.busy() && !interaction.isActive() && (asks || !guide.visiting())
  return (
    <div
      class="balloon talk ready"
      data-asks={asks ? '' : undefined}
      role="note"
      onClick={() => setCount(letters.length)}
    >
      {/* All of it is there from the start, so the bubble doesn't grow while he talks. */}
      <p aria-label={text}>
        <span aria-hidden="true">
          {letters.slice(0, count()).join('')}
          <span class="hawg-unsaid">{letters.slice(count()).join('')}</span>
        </span>
      </p>
      <Show when={options?.length && free()}>
        <div class="choices">
          <For each={options}>
            {(option) => (
              <KeycapButton.Keycap
                class={option.key === 'Escape' ? 'choice mute' : 'choice'}
                type="button"
                hotkey={option.key}
                label={option.key === 'Escape' ? 'Esc' : undefined}
                onPress={() => option.run()}
              >
                <span class="lbl">{option.label}</span>
              </KeycapButton.Keycap>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
