import { assets } from '@/routeAssets.gen'
import { createHotkey } from '@tanstack/solid-hotkeys'
import { createEffect, createMemo, For, onCleanup, Show } from 'solid-js'
import { stopsById, useWalkthrough } from './store'
import type { Line, Step, Stop } from './types'
import { SCRIPT, chipsCopy, dockFor, liveText, speakerName, splitTodo } from './walkthroughState'
import './walkthrough.css'

export function Portrait(props: { stop?: Stop | null }) {
  return (
    <div class="aw-portrait" data-flip={props.stop?.assetVariant === 'flipped' ? '' : undefined}>
      <Show
        when={props.stop}
        fallback={
          <div
            class="aw-face"
            style={{
              'background-image': `url(${assets['/_authed/']['skin_default_idle.png'].src})`,
            }}
          />
        }
      >
        {(stop) => <img alt="" src={assets['/_authed/application/'][`${stop().asset}.png`].src} />}
      </Show>
    </div>
  )
}

function LineBody(props: { line: Line; sectionTitle: string; revealed: number }) {
  const segments = createMemo(() => {
    let start = 0
    return splitTodo(props.line.text).map((segment) => {
      const offset = start
      start += segment.text.length
      return { ...segment, offset }
    })
  })
  const typed = () => (
    <span class="aw-typed" aria-hidden="true">
      <For each={segments()}>
        {(segment) => (
          <span class={segment.todo ? 'aw-todo' : undefined}>
            {segment.text.slice(0, Math.max(0, props.revealed - segment.offset))}
          </span>
        )}
      </For>
    </span>
  )
  return (
    <Show
      when={props.line.kind === 'quote'}
      fallback={
        <>
          <div class="aw-text">
            <Show when={props.line.kind === 'gap'}>
              <span class="aw-gapchip">Gap</span>
            </Show>
            {typed()}
          </div>
          <Show when={props.line.tag}>
            {(tag) => (
              <div>
                <span class="aw-tag">{tag()}</span>
              </div>
            )}
          </Show>
        </>
      }
    >
      <div class="aw-speclabel">
        PostHog spec <em>· {props.sectionTitle}</em>
      </div>
      <blockquote class="aw-quote aw-text">
        <Show when={props.line.lead}>
          {(lead) => (
            <>
              <span class="aw-lead">{lead()}.</span>{' '}
            </>
          )}
        </Show>
        {typed()}
      </blockquote>
    </Show>
  )
}

function NarrationStep(props: { step: Step; stop: Stop | null; sectionTitle: string }) {
  const walkthrough = useWalkthrough()
  const body = (line: Line) => (
    <LineBody line={line} sectionTitle={props.sectionTitle} revealed={walkthrough.revealed[line.id] ?? 0} />
  )
  const current = props.step
  if (!current.pair) {
    return (
      <div class="aw-solo">
        <Portrait stop={current.line.speaker === 'hog' ? props.stop : null} />
        <div>
          <div class="aw-speclabel">{speakerName(current.line, props.stop)}</div>
          {body(current.line)}
        </div>
      </div>
    )
  }
  return (
    <div class="aw-ledger">
      <div class="aw-col">
        <div class="aw-colhead">
          <Portrait stop={props.stop} />
          <div>
            <b>{props.stop?.hog}</b>
            <br />
            <span>PostHog wants</span>
          </div>
        </div>
        {body(current.quote)}
      </div>
      <div class="aw-col" data-waiting={walkthrough.waiting() ? '' : undefined}>
        <div class="aw-colhead">
          <Portrait />
          <div>
            <b>Me</b>
            <br />
            <span>I bring</span>
          </div>
        </div>
        <For each={current.answers} fallback={<div class="aw-text">…</div>}>
          {body}
        </For>
      </div>
    </div>
  )
}

export function WalkthroughHud() {
  const walkthrough = useWalkthrough()
  const { state, visited, targets } = walkthrough
  const narrating = () => state.mode === 'narrate'
  const choosing = () => state.mode === 'chips'
  const open = () => narrating() || choosing()
  const copy = createMemo(() => chipsCopy(state.lastStopId, visited().size, SCRIPT.stops.length))
  const sectionTitle = () =>
    state.kind === 'intro' ? SCRIPT.intro.sectionTitle : (walkthrough.stop()?.sectionTitle ?? '')
  const announcement = () => {
    if (choosing()) return `${copy().title} ${copy().sub}`
    const step = walkthrough.step()
    return narrating() && step ? liveText(step, walkthrough.stop()) : ''
  }
  let box: HTMLElement | undefined
  createEffect(() => {
    const chips = choosing()
    if (!open()) return
    const frame = requestAnimationFrame(() => {
      const target = chips ? box?.querySelector<HTMLButtonElement>('.aw-chip') : box
      target?.focus({ preventScroll: true })
    })
    onCleanup(() => cancelAnimationFrame(frame))
  })

  for (const key of ['Space', 'Enter'] as const) {
    createHotkey(key, () => void walkthrough.next(), {
      preventDefault: true,
      requireReset: true,
      conflictBehavior: 'allow',
      get enabled() {
        if (!narrating()) return false
        const button = document.activeElement?.closest('button')
        return !button || (box?.contains(button) && button.hasAttribute('data-aw-next')) === true
      },
    })
  }
  createHotkey('Escape', walkthrough.leave, {
    requireReset: true,
    conflictBehavior: 'allow',
    get enabled() {
      return open()
    },
  })
  const numbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const
  for (const [index, key] of numbers.entries()) {
    createHotkey(
      key,
      () => {
        const target = targets()[index]
        if (target) walkthrough.chooseChip(target)
      },
      {
        requireReset: true,
        conflictBehavior: 'allow',
        get enabled() {
          return choosing()
        },
      },
    )
  }

  return (
    <>
      <section
        ref={box}
        class="aw-box"
        data-surface="paper"
        data-dock={narrating() && state.kind ? dockFor(state.kind, state.stopId) : 'bottom'}
        aria-label="Narration"
        aria-hidden={open() ? undefined : true}
        tabindex={-1}
        hidden={!open()}
        inert={!open()}
        onClick={(event) => {
          if (narrating() && !(event.target instanceof Element && event.target.closest('button')))
            void walkthrough.next()
        }}
      >
        <Show when={narrating() && walkthrough.step()} keyed>
          {(step) => <NarrationStep step={step} stop={walkthrough.stop()} sectionTitle={sectionTitle()} />}
        </Show>
        <Show when={choosing()}>
          <div class="aw-chipsview">
            <h3>{copy().title}</h3>
            <p>{copy().sub}</p>
            <div class="aw-chips">
              <For each={targets()}>
                {(target, index) => {
                  const stop = target === 'wrap' ? null : stopsById[target]
                  const isVisited = () => stop && visited().has(stop.id)
                  return (
                    <button
                      class={stop ? 'aw-chip' : 'aw-chip aw-wrap'}
                      type="button"
                      data-visited={isVisited() ? '' : undefined}
                      onClick={() => walkthrough.chooseChip(target)}
                    >
                      <Show when={isVisited()}>
                        <span class="aw-tick" aria-label="visited">
                          ✓
                        </span>
                      </Show>
                      <Portrait stop={stop} />
                      <div>
                        <b>{stop?.sectionTitle ?? 'Wrap up'}</b>
                        <small>{stop?.hog ?? 'See my scorecard'}</small>
                      </div>
                      <kbd>{index() + 1}</kbd>
                    </button>
                  )
                }}
              </For>
            </div>
          </div>
        </Show>
        <Show when={open()}>
          <div class="aw-foot">
            <Show when={narrating()}>
              <span class="aw-progress">
                {state.index + 1} / {state.steps.length}
              </span>
            </Show>
            <Show when={state.lastStopId}>
              <button class="aw-ghost" type="button" onClick={walkthrough.openOriginalSpec}>
                View in original spec
              </button>
            </Show>
            <span class="aw-spacer" />
            <button class="aw-keycap" type="button" onClick={walkthrough.leave}>
              {choosing() ? 'Explore freely' : 'Leave'} <kbd>Esc</kbd>
            </button>
            <Show when={narrating()}>
              <button class="aw-keycap aw-mustard" type="button" data-aw-next onClick={() => void walkthrough.next()}>
                Next <kbd>Space</kbd>
              </button>
            </Show>
          </div>
        </Show>
      </section>
      <div class="sr-only" aria-live="polite">
        {announcement()}
      </div>
    </>
  )
}
