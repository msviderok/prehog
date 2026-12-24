import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from 'solid-js'
import { Speech } from '../../-components/encounter-ui/Speech'
import { useGlobalState } from '../../-components/GlobalStateContext'
import { registerEncounterSlot, useEncounterUi } from '../../-components/interactive-layer/context'
import type { Speaker } from '../../-components/sceneRegistry'
import { useSite, type Choice, type Line, type Spot } from './site'

type Talker = Pick<Speaker, 'piece'> & Partial<Speaker>

/** Like `InteractiveNode.Talk`, for somebody who has more than one thing to say. */
export function SiteTalk(props: { spot: Spot; speaker: Talker }) {
  return registerEncounterSlot('talk', () => <Conversation {...props} />)
}

function Conversation(props: { spot: Spot; speaker: Talker }) {
  const site = useSite()
  const { active } = useEncounterUi()
  // Whoever comes back hears the first line again.
  createEffect(on(active, (here) => here && site.open(props.spot)))
  const line = () => site.lines()[props.spot]
  return (
    <Speech speaker={props.speaker}>
      <Show when={line()} keyed>
        {(line) => <Words line={line} spot={props.spot} named={props.speaker.name !== undefined} />}
      </Show>
    </Speech>
  )
}

function Words(props: { line: Line; spot: Spot; named: boolean }) {
  const site = useSite()
  const { active, reduced } = useEncounterUi()
  const { interaction } = useGlobalState()
  const { line } = props
  const letters = [...line.text]
  const typed = props.named && !line.head && !site.heard.has(line.text)
  const [count, setCount] = createSignal(typed ? 0 : letters.length)
  const [ready, setReady] = createSignal(false)
  const enabled = createMemo(() => ready() && active() && !site.busy() && !interaction.isActive())
  let skip: (() => void) | undefined

  createEffect(() => {
    setReady(false)
    if (!active()) return
    const finish = () => {
      setReady(true)
      line.onReady?.()
    }
    if (!typed || reduced() || site.heard.has(line.text)) {
      setCount(letters.length)
      const timer = setTimeout(finish, reduced() ? 0 : line.head ? 120 : 310)
      onCleanup(() => clearTimeout(timer))
      return
    }
    site.heard.add(line.text)
    let typing: ReturnType<typeof setInterval> | undefined
    let done: ReturnType<typeof setTimeout> | undefined
    let eaten: string | undefined
    const start = setTimeout(() => {
      typing = setInterval(() => {
        if (setCount((count) => count + 1) >= letters.length) skip?.()
      }, 25)
    }, 200)
    skip = () => {
      skip = undefined
      clearTimeout(start)
      clearInterval(typing)
      setCount(letters.length)
      done = setTimeout(finish, 120)
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.code !== eaten) {
        if (!skip || !['Space', 'Enter', 'KeyE', 'KeyI'].includes(event.code)) return
        const { target } = event
        if (target instanceof HTMLElement && (target.matches('input, textarea') || target.isContentEditable)) return
        eaten = event.code
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      skip?.()
    }
    const keyup = (event: KeyboardEvent) => {
      if (event.code !== eaten) return
      eaten = undefined
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', keydown, true)
    window.addEventListener('keyup', keyup, true)
    onCleanup(() => {
      clearTimeout(start)
      clearInterval(typing)
      clearTimeout(done)
      window.removeEventListener('keydown', keydown, true)
      window.removeEventListener('keyup', keyup, true)
      skip = undefined
    })
  })

  return (
    <div
      class="balloon"
      classList={{ talk: props.named, 'site-talk': props.named, ready: ready() }}
      role="note"
      onClick={() => skip?.()}
    >
      <Show when={line.head}>
        <h3>{line.head}</h3>
      </Show>
      {/* All of it is there from the start, so the bubble doesn't grow while they talk. */}
      <p aria-label={line.text}>
        <span aria-hidden="true">
          {letters.slice(0, count()).join('')}
          <span class="site-unsaid">{letters.slice(count()).join('')}</span>
        </span>
      </p>
      <Show when={line.proof}>
        <span class="site-proof">{line.proof}</span>
      </Show>
      <Show when={line.choices?.length}>
        <div class="choices">
          <For each={line.choices}>
            {(choice, index) => (
              <Option
                choice={choice}
                index={index()}
                enabled={enabled()}
                onPress={() => site.choose(props.spot, choice)}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}

/** Looks like `ChoiceRow`. That one is off while the player can't walk, and on the tower or the truck they can't. */
function Option(props: { choice: Choice; index: number; enabled: boolean; onPress: () => void }) {
  return (
    <KeycapButton.Keycap
      class="choice"
      type="button"
      hotkey={props.choice.key}
      disabled={!props.enabled}
      onPress={() => props.onPress()}
      style={{ '--d': `${props.index * 70}ms` }}
    >
      <span class="arrow" aria-hidden="true">
        ▸
      </span>
      <span class="lbl">{props.choice.label}</span>
    </KeycapButton.Keycap>
  )
}
