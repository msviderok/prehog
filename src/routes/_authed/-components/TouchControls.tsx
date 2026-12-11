import { flickStep, followRing, stickSpeed } from '@/lib/touch-physics'
import { clamp } from '@/lib/utils'
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack } from 'solid-js'
import { useGlobalState } from './GlobalStateContext'

const IGNORE =
  'button, a, input, textarea, select, label, [role="button"], [role="dialog"], [contenteditable="true"], [data-interactive], [data-surface], [data-no-drag], .marker'
const HINT_KEY = 'prehog.touchHintSeen'

type Stick = { id: number; c: Coords; f: Coords; armed: boolean }

export function TouchControls() {
  const { player, touchPhysics, gameState } = useGlobalState()
  const [coarse, setCoarse] = createSignal(false)
  const [touchSeen, setTouchSeen] = createSignal(false)
  const [stick, setStick] = createSignal<Stick | null>(null)
  const [hintSeen, setHintSeen] = createSignal(false)
  let lastStick: Stick | null = null
  const renderedStick = () => stick() ?? lastStick
  const visible = createMemo(() => {
    const mode = touchPhysics.settings().touchUi
    return mode === 'on' || (mode === 'auto' && (coarse() || touchSeen()))
  })
  const radius = () => touchPhysics.settings().ringPx / 2

  function updateInput(current: Stick) {
    const offset = current.f.x - current.c.x
    const speed = stickSpeed(Math.abs(offset) / radius(), touchPhysics.settings())
    player.setTouchInput({ direction: speed === 0 ? 0 : offset < 0 ? -1 : 1, speed })
  }

  function releaseStick() {
    if (!stick()) return
    setStick(null)
    player.setTouchInput(null)
  }

  createEffect(() => {
    if (!visible() || player.isLocked()) untrack(releaseStick)
  })
  createEffect(on(() => gameState.currentScene(), releaseStick, { defer: true }))
  createEffect(
    on(touchPhysics.settings, () => {
      const current = stick()
      if (current) updateInput(current)
    }),
  )
  createEffect(() => {
    if (!player.hasMoved() || hintSeen()) return
    setHintSeen(true)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      // The hint still disappears for this session.
    }
  })

  onMount(() => {
    try {
      if (localStorage.getItem(HINT_KEY) === '1') setHintSeen(true)
    } catch {
      // Storage can be disabled.
    }

    const media = matchMedia('(hover: none) and (pointer: coarse)')
    const updateCoarse = () => setCoarse(media.matches)
    updateCoarse()
    media.addEventListener('change', updateCoarse)

    function start(event: PointerEvent) {
      if (event.pointerType === 'touch') setTouchSeen(true)
      if (!visible() || player.isLocked() || stick()) return
      const active = document.activeElement
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      )
        return
      if (event.target instanceof Element && event.target.closest(IGNORE)) return

      const point = { x: event.clientX, y: event.clientY }
      lastStick = { id: event.pointerId, c: point, f: point, armed: true }
      setStick(lastStick)
      player.setTouchInput({ direction: 0, speed: 0 })
      if (!(event.target instanceof Element && event.target.closest('[data-slot="popover-backdrop"]'))) {
        event.preventDefault()
      }
    }

    function move(event: PointerEvent) {
      const current = stick()
      if (!current || current.id !== event.pointerId) return
      const f = { x: event.clientX, y: event.clientY }
      const c = followRing(current.c, f, radius())
      const config = touchPhysics.settings()
      const flick = flickStep(current.armed, (c.y - f.y) / radius(), config)
      const next = { id: current.id, c, f, armed: flick.armed }
      lastStick = next
      setStick(next)
      updateInput(next)
      if (flick.jump && player.jump() && config.hapticMs > 0) {
        try {
          navigator.vibrate?.(config.hapticMs)
        } catch {
          // Vibration can be unavailable or denied.
        }
      }
    }

    function end(event: PointerEvent) {
      if (stick()?.id === event.pointerId) releaseStick()
    }

    function onVisibilityChange() {
      if (document.hidden) releaseStick()
    }

    window.addEventListener('pointerdown', start)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    window.addEventListener('blur', releaseStick)
    document.addEventListener('visibilitychange', onVisibilityChange)
    onCleanup(() => {
      media.removeEventListener('change', updateCoarse)
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      window.removeEventListener('blur', releaseStick)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      releaseStick()
    })
  })

  const active = () => stick() !== null
  createEffect(
    on(active, (isActive) => {
      if (!isActive) return
      const preventGesture = (event: Event) => event.preventDefault()
      window.addEventListener('touchmove', preventGesture, { passive: false })
      window.addEventListener('contextmenu', preventGesture)
      onCleanup(() => {
        window.removeEventListener('touchmove', preventGesture)
        window.removeEventListener('contextmenu', preventGesture)
      })
    }),
  )

  const knob = (axis: 'x' | 'y') => {
    const current = renderedStick()
    return current ? clamp(-radius(), current.f[axis] - current.c[axis], radius()) : 0
  }

  return (
    <div
      class="tc"
      aria-hidden="true"
      hidden={!visible()}
      data-hidden={player.isLocked() ? '' : undefined}
      style={{
        '--tc-ring': `${touchPhysics.settings().ringPx}px`,
        '--tc-knob': `${touchPhysics.settings().knobPx}px`,
      }}
    >
      <div
        class="tc-stick"
        data-active={active() && !player.isLocked() ? '' : undefined}
        style={{ '--cx': `${renderedStick()?.c.x ?? 0}`, '--cy': `${renderedStick()?.c.y ?? 0}` }}
      >
        <svg
          class="tc-stick-flick"
          data-armed={renderedStick()?.armed === false ? 'false' : 'true'}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="m18 15-6-6-6 6" />
        </svg>
        <div
          class="tc-knob"
          data-run={active() && player.isRunning() ? '' : undefined}
          style={{ '--kx': `${knob('x')}`, '--ky': `${knob('y')}` }}
        />
      </div>
      <div class="tc-hint" role="status" data-gone={hintSeen() ? '' : undefined}>
        <b>Drag to walk</b>
        <span>flick up to jump</span>
      </div>
    </div>
  )
}
