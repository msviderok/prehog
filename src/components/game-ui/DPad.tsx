import { crossWay, NO_WAY, steering, type Way } from '@/lib/steering'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { phone } from './phone/phone'
import { createKeyHold } from '@tanstack/solid-hotkeys'
import { createEffect, createSignal, For, on, onCleanup, onMount } from 'solid-js'

/** Two taps this close together, and the second one runs. */
const DOUBLE_TAP_MS = 300
const ARMS = [
  { name: 'left', x: -1, y: 0, turn: 270 },
  { name: 'right', x: 1, y: 0, turn: 90 },
  { name: 'up', x: 0, y: -1, turn: 0 },
  { name: 'down', x: 0, y: 1, turn: 180 },
] as const

/**
 * The cross on the deck. Hold it to walk, slide to turn, and hold Shift or tap twice to run. It takes no focus, because
 * whoever has a keyboard already walks with the arrows.
 */
export function DPad() {
  const { player, gameState, touchPhysics } = useGlobalState()
  const shift = createKeyHold('Shift')
  const [way, setWay] = createSignal<Way>(NO_WAY)
  let pointer: { id: number; box: DOMRect; run: boolean } | undefined
  let tapped = { x: 0, at: 0 }

  function steer(next: Way) {
    setWay(next)
    if (!pointer) return
    const run = pointer.run || shift()
    player.setTouchInput({
      direction: next.x,
      dy: next.y,
      speed: next.x || next.y ? (run ? touchPhysics.settings().shiftRunMod : 1) : 0,
      forceRunning: run,
    })
  }

  function wayOf(event: PointerEvent, box: DOMRect) {
    return crossWay(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      ((event.clientY - box.top) / box.height) * 2 - 1,
    )
  }

  function press(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (pointer || event.button !== 0 || player.isLocked() || phone.hasKeys() || !steering.take('cross')) return
    const box = event.currentTarget.getBoundingClientRect()
    const next = wayOf(event, box)
    const run = next.x !== 0 && next.x === tapped.x && event.timeStamp - tapped.at < DOUBLE_TAP_MS
    pointer = { id: event.pointerId, box, run }
    tapped = { x: next.x, at: event.timeStamp }
    // A mouse button that is let go outside of the window counts too.
    event.currentTarget.setPointerCapture(event.pointerId)
    steer(next)
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== pointer?.id) return
    const next = wayOf(event, pointer.box)
    if (next.x !== way().x || next.y !== way().y) steer(next)
  }

  function release() {
    if (!pointer) return
    pointer = undefined
    steering.drop('cross')
    setWay(NO_WAY)
    player.setTouchInput(null)
  }
  const lift = (event: PointerEvent) => event.pointerId === pointer?.id && release()

  createEffect(on(shift, () => steer(way()), { defer: true }))
  createEffect(() => (player.isLocked() || phone.hasKeys()) && release())
  createEffect(on(gameState.currentScene, release, { defer: true }))
  onMount(() => {
    const onVisibilityChange = () => document.hidden && release()
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', onVisibilityChange)
    onCleanup(() => {
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      release()
    })
  })

  const held = (arm: (typeof ARMS)[number]) => (arm.x ? way().x === arm.x : way().y === arm.y)
  return (
    <div
      class="dpad"
      role="group"
      aria-label="Walk"
      data-interactive="true"
      style={{ '--tilt-x': way().x, '--tilt-y': way().y }}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={lift}
      onPointerCancel={lift}
      onLostPointerCapture={lift}
      onMouseDown={(event) => event.preventDefault()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <path class="well" d={CROSS} />
        <g class="cross">
          <path class="side" d={CROSS} transform="translate(0 7)" />
          <path class="top" d={CROSS} />
          <circle class="dimple" cx="90" cy="90" r="17" />
          <For each={ARMS}>
            {(arm) => (
              <path
                class="arrow"
                data-held={held(arm) ? '' : undefined}
                d="M90 19 105 42H75Z"
                transform={`rotate(${arm.turn} 90 90)`}
              />
            )}
          </For>
        </g>
      </svg>
      <For each={ARMS}>
        {(arm) => <button type="button" tabindex={-1} class="arm" data-way={arm.name} aria-label={`Walk ${arm.name}`} />}
      </For>
    </div>
  )
}

const CROSS =
  'M70 8H110Q120 8 120 18V60H162Q172 60 172 70V110Q172 120 162 120H120V162Q120 172 110 172H70Q60 172 60 162V120H18Q8 120 8 110V70Q8 60 18 60H60V18Q60 8 70 8Z'
