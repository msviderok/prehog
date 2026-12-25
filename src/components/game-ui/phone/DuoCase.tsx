import { SOUNDS } from '@/audio'
import { sound } from '@/audio/sound'
import type { TourStageId } from '@/routes/_authed/tour/-tourStages'
import { createEffect, createSignal, lazy, on, onCleanup, onMount, Show, Suspense, type ParentProps } from 'solid-js'
import { duo } from './duo'
import './duo.css'
import { focusOn } from './focus'
import { phone } from './phone'
import { scan } from './scan'
import { Strip } from './Strip'

const DuoSite = lazy(() => import('./DuoSite'))

type Phase = 'closed' | 'opening' | 'open' | 'closing'

const OPEN_MS = 640
const CLOSE_MS = 480
/** Somebody who takes it out on a site sees it closed first. */
const HOLD_MS = 180
/** The cover turns around the hinge, towards whoever looks at it. */
const TURN: Keyframe[] = [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }]
/**
 * A phone that opens like a book. The half with the buttons stays where it is. The other one is the cover: the small
 * screen on its front, the left side of the big one on its back. The big screen itself lies flat under it and is only
 * whole once it is open, so while the cover turns there is a picture of the site on it.
 */
export function DuoCase(props: ParentProps<{ root: () => HTMLElement | undefined }>) {
  const [phase, setPhase] = createSignal<Phase>('closed')
  const [stage, setStage] = createSignal<TourStageId>()
  const [ready, setReady] = createSignal(false)
  const wide = () => duo.site() !== undefined
  let cover!: HTMLDivElement
  let inner!: HTMLDivElement
  let back!: HTMLDivElement
  let turning: Animation | undefined
  let opened = false
  let outSince = 0

  function picture() {
    const copy = inner.cloneNode(true) as HTMLElement
    copy.classList.add('copy')
    copy.removeAttribute('inert')
    for (const media of copy.querySelectorAll('video, audio, iframe')) media.remove()
    back.replaceChildren(copy)
    const top = inner.querySelector('.hb-scroller')?.scrollTop ?? 0
    // Only what is shown can scroll, and the cover shows up when the new phase is in the page.
    queueMicrotask(() => copy.querySelector('.hb-scroller')?.scrollTo(0, top))
  }

  function rest() {
    setPhase(opened ? 'open' : 'closed')
    turning?.cancel()
    turning = undefined
    back.replaceChildren()
    if (opened) return
    setReady(false)
    setStage(undefined)
  }

  function turn(open: boolean) {
    opened = open
    setPhase(open ? 'opening' : 'closing')
    if (open) {
      const root = props.root()
      if (root) focusOn(root, 'page')
    }
    // Changed their mind on the way.
    if (turning) return turning.reverse()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return rest()
    picture()
    const effects = SOUNDS.effects
    ;(open ? effects.tourAssetLift : effects.tourAssetDrop).play()
    turning = cover.animate(TURN, {
      duration: open ? OPEN_MS : CLOSE_MS,
      delay: open && performance.now() - outSince < 300 ? HOLD_MS : 0,
      easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
      direction: open ? 'normal' : 'reverse',
      fill: 'both',
    })
    turning.finished.then(
      () => {
        SOUNDS.ui.keydown.play('default')
        rest()
      },
      () => {},
    )
  }

  createEffect(on(phone.isOpen, (out) => out && (outSince = performance.now())))
  createEffect(() => scan.busy() && void DuoSite.preload())
  createEffect(() => {
    const site = duo.site()
    if (site) setStage(site)
  })
  createEffect(
    on([wide, ready], ([open, there]) => {
      if (open === opened) return
      if (open) return there && turn(true)
      turn(false)
    }),
  )
  // Left before the site was there.
  createEffect(() => !wide() && !opened && phase() === 'closed' && setStage(undefined))
  createEffect(() => document.documentElement.toggleAttribute('data-duo-open', wide()))
  onMount(() => void DuoSite.preload())
  onCleanup(() => {
    turning?.cancel()
    document.documentElement.removeAttribute('data-duo-open')
  })

  return (
    <div class="duo" data-phase={phase()}>
      <Edge />
      <div class="hinge" aria-hidden="true" />
      <div class="base" />
      <div class="inner" ref={inner} inert={!wide()}>
        <Show when={stage()} keyed>
          {(id) => (
            <Suspense>
              <DuoSite stage={id} active={wide()} onReady={() => setReady(true)} />
            </Suspense>
          )}
        </Show>
      </div>
      <div class="cover" ref={cover}>
        <div class="front" inert={wide()}>
          <div class="glass">
            {props.children}
            <Strip />
          </div>
        </div>
        <div class="back" ref={back} inert aria-hidden="true" />
      </div>
    </div>
  )
}

/** The buttons in the metal. Everything they do is on the screen too, so the keyboard doesn't stop here. */
function Edge() {
  return (
    <div class="edge">
      <button
        type="button"
        class="louder"
        tabindex="-1"
        aria-label="Sound on"
        title="Sound on"
        onClick={() => sound.set(true)}
      />
      <button
        type="button"
        class="quieter"
        tabindex="-1"
        aria-label="Sound off"
        title="Sound off"
        onClick={() => sound.set(false)}
      />
      <button
        type="button"
        class="power"
        tabindex="-1"
        aria-label="Put the phone away"
        title="Put away"
        onClick={() => phone.close()}
      />
      <button
        type="button"
        class="shutter"
        tabindex="-1"
        aria-label="Scan a code"
        title={scan.near() ? 'Scan the code' : 'Scanned codes'}
        onClick={() => {
          const start = scan.near()
          if (!start) return phone.go({ app: 'browser' })
          phone.close()
          start()
        }}
      />
    </div>
  )
}
