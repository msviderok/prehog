import { createEffect, createSignal, on, onCleanup, onMount } from 'solid-js'
import { framing } from '../framing/framing'

/** Where the visible street is on the page. `anchor` goes on any element inside of the scene. */
export function useStreetRect() {
  const [rect, setRect] = createSignal<DOMRect>()
  let anchor!: HTMLElement
  onMount(() => {
    const viewport = anchor.closest('[data-viewport]')
    if (!viewport) return
    const update = () => setRect(viewport.getBoundingClientRect())
    createEffect(on(framing.layout, () => requestAnimationFrame(update)))
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    update()
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    })
  })
  return { rect, anchor: (el: HTMLElement) => void (anchor = el) }
}
