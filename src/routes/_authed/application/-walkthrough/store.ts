import { api } from '@/convex/api'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useMutation, useQuery } from 'convex-solidjs'
import { batch, createContext, createEffect, createMemo, createSignal, onCleanup, onMount, useContext } from 'solid-js'
import { createStore } from 'solid-js/store'
import { createTypewriter } from './typewriter'
import type { ChipTarget, Line, SceneKind, Step, StopId } from './types'
import { SCRIPT, STOP_X, chipTargets, stepsFor } from './walkthroughState'

type Mode = 'idle' | 'walking' | 'narrate' | 'chips'
interface WalkthroughState {
  mode: Mode
  kind: SceneKind | null
  stopId: StopId | null
  steps: Step[]
  index: number
  typing: boolean
  lastStopId: StopId | null
}

const dossierNodes: Record<StopId, string> = {
  values: 'hog-values',
  who: 'hog-role',
  do: 'hog-do',
  requirements: 'hog-requirements',
  nice: 'hog-nice-to-have',
}
const order = SCRIPT.stops.map((stop) => stop.id)
export const stopsById = Object.fromEntries(SCRIPT.stops.map((stop) => [stop.id, stop])) as Record<
  StopId,
  (typeof SCRIPT.stops)[number]
>

export function createWalkthrough() {
  const { interaction, player, gameState } = useGlobalState()
  const { data } = useQuery(api.applicationWalkthrough.getMyVisited, {})
  const markVisited = useMutation(api.applicationWalkthrough.markVisited)
  const visited = createMemo(() => new Set(data()))
  const [state, setState] = createStore<WalkthroughState>({
    mode: 'idle',
    kind: null,
    stopId: null,
    steps: [],
    index: 0,
    typing: false,
    lastStopId: null,
  })
  const [avatarX, setAvatarX] = createSignal(0)
  const [waiting, setWaiting] = createSignal(false)
  const [revealed, setRevealed] = createStore<Record<string, number>>({})
  const [settled, setSettled] = createSignal(false)
  const step = () => state.steps[state.index]
  const stop = () => (state.stopId ? stopsById[state.stopId] : null)
  const targets = createMemo(() => chipTargets(state.lastStopId, visited(), order))
  const speaker = createMemo(() => {
    const current = step()
    if (state.mode !== 'narrate' || !current) return null
    const hogSpeaking = current.pair ? waiting() : current.line.speaker === 'hog'
    return hogSpeaking ? state.stopId : 'me'
  })
  let typer: ReturnType<typeof createTypewriter> | undefined
  let walk = 0
  let saving = false
  let disposed = false
  let introConsidered = false

  function startTyping(current: Step, instant = false) {
    typer?.cancel()
    const groups = current.pair ? [[current.quote], current.answers] : [[current.line]]
    batch(() => {
      for (const line of groups.flat()) setRevealed(line.id, 0)
      setWaiting(current.pair)
      setState('typing', true)

      typer = createTypewriter(
        groups.map((lines, index) => ({
          length: lines.reduce((length, line) => length + line.text.length, 0),
          reveal(characters) {
            batch(() => {
              for (const line of lines) {
                const count = Math.min(line.text.length, characters)
                setRevealed(line.id, count)
                characters -= count
              }
            })
          },
          onGroupDone: index === 0 ? () => setWaiting(false) : undefined,
        })),
        () => setState('typing', false),
      )
      typer.start(instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    })
  }

  function lock() {
    interaction.start({ type: 'narration', nodeId: 'walkthrough' })
  }

  function startScene(kind: SceneKind, lines: Line[], stopId: StopId | null = null) {
    const steps = stepsFor(lines)
    batch(() => {
      lock()
      setAvatarX(player.x)
      setState({ mode: 'narrate', kind, stopId, steps, index: 0, lastStopId: stopId })
      startTyping(steps[0]!)
    })
  }

  function startIntro() {
    startScene(
      'intro',
      SCRIPT.intro.lines.map((line) => ({ ...line, speaker: 'me' })),
    )
  }

  function leave() {
    walk++
    batch(() => {
      typer?.finish()
      setState({ mode: 'idle', kind: null, stopId: null, steps: [], index: 0, typing: false })
      if (interaction.data().type === 'narration') interaction.finish()
    })
  }

  async function walkTo(x: number) {
    if (state.mode === 'narrate' || state.mode === 'chips') leave()
    const request = ++walk
    const { walkableMinX, walkableMaxX } = gameState.scene('application').static
    const target = Math.min(Math.max(x, walkableMinX), walkableMaxX)
    const distance = target - player.x
    setState('mode', 'walking')
    await player.autoWalkTo(x)
    if (disposed || request !== walk) return false
    const canceled = Math.abs(distance) >= 0.5 && (target - player.x) * Math.sign(distance) > 0
    if (gameState.currentScene() !== 'application' || interaction.isActive() || canceled) {
      setState('mode', 'idle')
      return false
    }
    return true
  }

  async function openStop(id: StopId) {
    if (await walkTo(STOP_X[id])) startScene('stop', stopsById[id].lines, id)
  }

  async function wrapUp() {
    if (await walkTo(4))
      startScene(
        'outro',
        SCRIPT.outro.lines.map((line) => ({ ...line, speaker: 'me' })),
      )
  }

  async function next() {
    if (state.mode !== 'narrate' || saving) return
    if (state.typing) {
      typer?.finish()
      return
    }
    const nextStep = state.steps[state.index + 1]
    if (nextStep) {
      batch(() => {
        setState('index', state.index + 1)
        startTyping(nextStep)
      })
      return
    }
    if (state.kind === 'outro') {
      leave()
      interaction.start({
        type: 'dialog',
        nodeId: 'walkthrough-scorecard',
        onStart() {},
        onFinish() {},
      })
      return
    }
    if (state.stopId) {
      const request = walk
      saving = true
      try {
        await markVisited.mutate({ stopId: state.stopId })
      } catch {
        return
      } finally {
        saving = false
      }
      if (disposed || request !== walk) return
    }
    setState('mode', 'chips')
  }

  function chooseChip(target: ChipTarget) {
    if (state.mode !== 'chips') return
    if (target === 'wrap') void wrapUp()
    else void openStop(target)
  }

  function openOriginalSpec() {
    const id = state.lastStopId
    const mode = state.mode
    if (!id || saving || (mode !== 'narrate' && mode !== 'chips')) return
    batch(() => {
      typer?.finish()
      setState('mode', 'idle')
      interaction.start({
        type: 'dialog',
        nodeId: dossierNodes[id],
        onStart() {},
        onFinish() {
          if (disposed) return
          lock()
          setState('mode', mode)
        },
      })
    })
  }

  onMount(() => {
    const timeout = setTimeout(() => setSettled(true), 400)
    onCleanup(() => clearTimeout(timeout))
  })
  createEffect(() => {
    const loaded = data()
    if (introConsidered || !settled() || loaded === undefined || interaction.isActive() || state.mode !== 'idle') return
    introConsidered = true
    if (loaded.length === 0 && state.lastStopId === null) startIntro()
  })
  onCleanup(() => {
    disposed = true
    typer?.cancel()
    const active = interaction.data()
    const walkthroughDialog =
      active.type === 'dialog' &&
      (active.nodeId === 'walkthrough-scorecard' || Object.values(dossierNodes).includes(active.nodeId))
    if (active.type === 'narration' || walkthroughDialog) interaction.finish()
  })

  return {
    state,
    avatarX,
    waiting,
    revealed,
    step,
    stop,
    targets,
    speaker,
    visited,
    startIntro,
    openStop,
    wrapUp,
    next,
    leave,
    chooseChip,
    openOriginalSpec,
  }
}

export const WalkthroughContext = createContext<ReturnType<typeof createWalkthrough>>()

export function useWalkthrough() {
  const context = useContext(WalkthroughContext)
  if (!context) throw new Error('Walkthrough context is missing')
  return context
}
