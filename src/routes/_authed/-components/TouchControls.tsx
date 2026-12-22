import { Button } from '@/components/ui/button'
import { steering } from '@/lib/steering'
import { followRing, stickSpeed } from '@/lib/touch-physics'
import { clamp } from '@/lib/utils'
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack } from 'solid-js'
import { framing, TOUCH_ONLY } from './framing/framing'
import { useGlobalState } from './GlobalStateContext'

const IGNORE =
  'button, a, input, textarea, select, label, [role="button"], [role="dialog"], [contenteditable="true"], [data-interactive], [data-surface], [data-no-drag], .marker'
const HINT_KEY = 'prehog.touchHintSeen'

type Stick = { id: number; c: Coords; f: Coords }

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
    const dx = current.f.x - current.c.x
    const dy = current.f.y - current.c.y
    const speed = stickSpeed(Math.hypot(dx, dy) / radius(), touchPhysics.settings())
    player.setTouchInput({
      direction: !speed || !dx ? 0 : dx < 0 ? -1 : 1,
      speed,
      dx: speed ? dx : 0,
      dy: speed ? dy : 0,
    })
  }

  function releaseStick() {
    if (!stick()) return
    setStick(null)
    steering.drop('stick')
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

    const media = matchMedia(TOUCH_ONLY)
    const updateCoarse = () => setCoarse(media.matches)
    updateCoarse()
    // Below the street there is a place for the thumb only while somebody uses it.
    createEffect(() => framing.useThumbs(visible()))
    media.addEventListener('change', updateCoarse)

    function start(event: PointerEvent) {
      const onControl = event.target instanceof Element && event.target.closest(IGNORE) !== null
      // Not for a tap on a button: the controls that come in would push it away from under the finger.
      if (event.pointerType === 'touch' && !onControl) setTouchSeen(true)
      if (!visible() || player.isLocked() || stick()) return
      const active = document.activeElement
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      )
        return
      if (onControl || !steering.take('stick')) return

      const point = { x: event.clientX, y: event.clientY }
      latest = point
      lastStick = { id: event.pointerId, c: point, f: point }
      setStick(lastStick)
      player.setTouchInput({ direction: 0, speed: 0 })
      if (!(event.target instanceof Element && event.target.closest('[data-slot="popover-backdrop"]'))) {
        event.preventDefault()
      }
    }

    // Screens can report touches more often than they draw. Only the last one before a frame matters.
    let moveFrame: number | undefined
    let latest: Coords = { x: 0, y: 0 }

    function move(event: PointerEvent) {
      if (stick()?.id !== event.pointerId) return
      latest = { x: event.clientX, y: event.clientY }
      moveFrame ??= requestAnimationFrame(applyMove)
    }

    function applyMove() {
      moveFrame = undefined
      const current = stick()
      if (!current) return
      const f = latest
      const c = followRing(current.c, f, radius())
      const next = { id: current.id, c, f }
      lastStick = next
      setStick(next)
      updateInput(next)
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
      if (moveFrame !== undefined) cancelAnimationFrame(moveFrame)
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
        <div
          class="tc-knob"
          data-run={active() && player.isRunning() ? '' : undefined}
          style={{ '--kx': `${knob('x')}`, '--ky': `${knob('y')}` }}
        />
      </div>
      {/* The console below the street has its own. */}
      {visible() && !player.isLocked() && framing.layout()?.frame !== 'deck' && (
        <Button
          variant="keycap"
          size="keycap"
          aria-label="Jump"
          class="pointer-events-auto absolute right-5 min-h-11 min-w-11 touch-none select-none"
          style={{ bottom: 'calc(var(--jump-bottom, 1.25rem) + env(safe-area-inset-bottom))' }}
          onClick={() => player.jump()}
        >
          <span>Jump</span>
        </Button>
      )}
      <div
        class="tc-hint"
        role="status"
        data-gone={hintSeen() ? '' : undefined}
      >
        <b>Drag to walk</b>
      </div>
    </div>
  )
}
