import { createSignal, onCleanup, onMount, Show } from 'solid-js'

const ACTION_TOOLTIP_DELAY_MS = 500

type Tip = { anchor: HTMLElement; text: string }
export type ShowActionTooltip = (anchor: HTMLElement, text: string, holdMs?: number) => void

const frameTips = new WeakMap<Element, ShowActionTooltip>()

export const showTip: ShowActionTooltip = (anchor, text, holdMs) => {
  const frame = anchor.closest('.hb-frame')
  if (frame) frameTips.get(frame)?.(anchor, text, holdMs)
}

export function createActionTooltip(id: string, frame: () => HTMLElement) {
  const [tip, setTip] = createSignal<Tip>()
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let dismissCurrent: (() => void) | undefined

  function hideTip() {
    clearTimeout(hoverTimer)
    clearTimeout(holdTimer)
    holdTimer = undefined
    release(hideTip)
    setTip(undefined)
  }

  function release(dismiss: () => void) {
    if (dismissCurrent === dismiss) dismissCurrent = undefined
  }

  function dismissAll() {
    hideTip()
    const dismiss = dismissCurrent
    dismissCurrent = undefined
    dismiss?.()
  }

  function claim(dismiss: () => void) {
    if (dismissCurrent !== dismiss) dismissAll()
    dismissCurrent = dismiss
  }

  const displayTip: ShowActionTooltip = (anchor, text, holdMs) => {
    if (!text || !frame().contains(anchor) || !anchor.getClientRects().length) return
    claim(hideTip)
    clearTimeout(hoverTimer)
    clearTimeout(holdTimer)
    holdTimer = holdMs ? setTimeout(hideTip, holdMs) : undefined
    setTip({ anchor, text })
  }

  function dismissAction() {
    const visible = !!tip()
    hideTip()
    return visible
  }

  onMount(() => {
    const element = frame()
    frameTips.set(element, displayTip)
    onCleanup(() => frameTips.delete(element))
  })
  onCleanup(dismissAll)
  return {
    id,
    frame,
    tip,
    showTip,
    hideTip,
    dismissAction,
    dismissAll,
    claim,
    release,
    armHover(anchor: HTMLElement) {
      clearTimeout(hoverTimer)
      if (tip()?.anchor === anchor) return
      hoverTimer = setTimeout(() => showTip(anchor, anchor.dataset.tip ?? ''), ACTION_TOOLTIP_DELAY_MS)
    },
    leaveHover() {
      clearTimeout(hoverTimer)
      if (holdTimer === undefined) hideTip()
    },
  }
}

export type ActionTooltipController = ReturnType<typeof createActionTooltip>

function control(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null
}

export function ActionTooltip(props: { controller: ActionTooltipController }) {
  const controller = props.controller
  onMount(() => {
    const frame = controller.frame()
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    // Focus tooltips are for Tab navigation only, not for focus moved by code (e.g. dialog open).
    let tabbing = false
    window.addEventListener('keydown', (event) => (tabbing = event.key === 'Tab'), { ...options, capture: true })
    window.addEventListener('pointerdown', () => (tabbing = false), { ...options, capture: true })
    frame.addEventListener(
      'mouseover',
      (event) => {
        const anchor = control(event.target)
        if (anchor && anchor !== control(event.relatedTarget)) controller.armHover(anchor)
      },
      options,
    )
    frame.addEventListener(
      'mouseout',
      (event) => {
        const anchor = control(event.target)
        if (anchor && anchor !== control(event.relatedTarget)) controller.leaveHover()
      },
      options,
    )
    frame.addEventListener(
      'pointerdown',
      (event) => {
        if (!control(event.target)?.matches('.hb-light.hb-y, .hb-stagebtn')) controller.hideTip()
      },
      options,
    )
    frame.addEventListener(
      'focusin',
      (event) => {
        const anchor = control(event.target)
        if (tabbing && anchor && anchor === event.target && anchor.matches(':focus-visible')) {
          controller.showTip(anchor, anchor.dataset.tip ?? '')
        }
      },
      options,
    )
    frame.addEventListener('focusout', controller.hideTip, options)
    onCleanup(() => listeners.abort())
  })

  function position(element: HTMLDivElement, anchor: HTMLElement) {
    const id = controller.id
    const descriptions = (anchor.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    anchor.setAttribute('aria-describedby', [...descriptions, id].join(' '))
    onCleanup(() => {
      if (descriptions.length) anchor.setAttribute('aria-describedby', descriptions.join(' '))
      else anchor.removeAttribute('aria-describedby')
    })
    queueMicrotask(() => {
      if (!element.isConnected) return
      const frame = controller.frame()
      const frameRect = frame.getBoundingClientRect()
      const anchorRect = anchor.getBoundingClientRect()
      const scale = frameRect.width / frame.offsetWidth
      if (!scale) return
      const x = (anchorRect.left - frameRect.left + anchorRect.width / 2) / scale - element.offsetWidth / 2
      const y = (anchorRect.bottom - frameRect.top) / scale + 6
      const left = Math.max(6, Math.min(x, frame.offsetWidth - element.offsetWidth - 6))
      // Absolute offsets start at the frame's padding edge, inside its border.
      element.style.left = `${left - frame.clientLeft}px`
      element.style.top = `${y - frame.clientTop}px`
      element.style.visibility = 'visible'
    })
  }

  return (
    <Show when={controller.tip()} keyed>
      {(tip) => (
        <div
          class="hb-ftip"
          data-surface="hud"
          role="tooltip"
          id={controller.id}
          style={{ visibility: 'hidden' }}
          ref={(element) => position(element, tip.anchor)}
        >
          {tip.text}
        </div>
      )}
    </Show>
  )
}
