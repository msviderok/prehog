import { SOUNDS } from '@/audio'
import { batch, createEffect, createSignal, lazy, on, onCleanup, Show, Suspense, type ParentProps } from 'solid-js'
import { focusOn } from './focus'
import { land, LAND } from './land'
import { phone } from './phone'
import { scan } from './scan'

const StageSite = lazy(() => import('./StageSite'))

const TURN_MS = 520
const BACK_MS = 400
/** Somebody who takes it out on a site sees it upright first. */
const HOLD_MS = 180
/** Longer than it takes to slide out, see `phone.css`. */
const AWAY_MS = 260
const EASING = 'cubic-bezier(0.6, 0, 0.2, 1)'

/**
 * The body of a phone that lies down for a site. All of it turns: the case, the art on it, what sticks out, and the
 * chin with the buttons, which ends up on the right. What is on the screen turns the other way, so it stays upright.
 *
 * It takes its new shape at once. The animation starts from where the upright phone was and only moves layers.
 */
export function LandCase(props: ParentProps<{ root: () => HTMLElement | undefined }>) {
  const [lying, setLying] = createSignal(false)
  let body!: HTMLDivElement
  let turning: Animation[] = []
  let down = false
  let outSince = 0

  function stop() {
    for (const animation of turning) animation.cancel()
    turning = []
  }

  /** Upright again, and the site is gone. */
  function stand() {
    stop()
    down = false
    batch(() => {
      setLying(false)
      land.setReady(false)
      land.setHosted(undefined)
    })
  }

  function rest() {
    if (!down) return stand()
    stop()
  }

  function turn(next: boolean) {
    const upright = props.root()
    down = next
    // Changed their mind on the way.
    if (turning.length) return turning.forEach((animation) => animation.reverse())
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    // Measured before it takes the new shape. Its own size, without the way it slides in.
    const width = upright?.offsetWidth ?? 0
    const height = upright?.offsetHeight ?? 0
    setLying(true)
    if (next && upright) focusOn(upright, 'page')
    if (calm || !width) return rest()

    const { effects, ui } = SOUNDS
    ;(next ? effects.stageAssetLift : effects.stageAssetDrop).play()
    const fit = land.fit()
    const screen = body.querySelector<HTMLElement>('.land')!
    const timing: KeyframeAnimationOptions = {
      duration: next ? TURN_MS : BACK_MS,
      delay: next && performance.now() - outSince < 300 ? HOLD_MS : 0,
      easing: EASING,
      direction: next ? 'normal' : 'reverse',
      fill: 'both',
    }
    // `body` is drawn at `fit` already, so this is in px of its full size.
    const aside = LAND.width / 2 - width / fit / 2
    turning = [
      body.animate(
        [
          {
            transform: `translateX(${aside}px) rotate(90deg) scale(${height / fit / LAND.width}, ${width / fit / LAND.height})`,
          },
          { transform: 'translateX(0px) rotate(0deg) scale(1, 1)' },
        ],
        timing,
      ),
      // Large enough to fill the upright screen as well.
      screen.animate(
        [
          { transform: `rotate(-90deg) scale(${screen.offsetWidth / screen.offsetHeight})` },
          { transform: 'rotate(0deg) scale(1)' },
        ],
        timing,
      ),
      ...[...body.querySelectorAll('.chin svg')].map((icon) =>
        icon.animate([{ transform: 'rotate(-90deg)' }, { transform: 'rotate(0deg)' }], timing),
      ),
    ]
    turning[0]!.finished.then(
      () => {
        ui.keydown.play('default')
        rest()
      },
      () => {},
    )
  }

  createEffect(on(phone.isOpen, (out) => out && (outSince = performance.now())))
  createEffect(() => (scan.near() || scan.busy()) && void StageSite.preload())
  createEffect(
    on([land.site, land.on, phone.isOpen, land.ready], ([site, room, out, there]) => {
      if (site) {
        land.setHosted(site)
        if (there && !down) turn(true)
      } else if (!land.hosted()) return
      // The narrow browser goes on from here.
      else if (!room) stand()
      else if (!out) {
        const timer = setTimeout(stand, AWAY_MS)
        onCleanup(() => clearTimeout(timer))
      } else if (down) turn(false)
      else if (!turning.length) stand()
    }),
  )
  onCleanup(stand)

  return (
    <div class="body" ref={body} data-lying={lying() ? '' : undefined}>
      {props.children}
    </div>
  )
}

/** The site, over whatever was on the screen before. */
export function LandScreen() {
  return (
    <Show when={land.hosted()} keyed>
      {(id) => (
        <div class="land" inert={!land.site()}>
          <Suspense>
            <StageSite stage={id} active={land.site() !== undefined} onReady={() => land.setReady(true)} />
          </Suspense>
        </div>
      )}
    </Show>
  )
}
