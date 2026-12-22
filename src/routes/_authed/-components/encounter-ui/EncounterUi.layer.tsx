import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show } from 'solid-js'
import { Dynamic, Portal } from 'solid-js/web'
import { useGlobalState } from '../GlobalStateContext'
import { EncounterUiContext, InteractiveNodeContext } from '../interactive-layer/context'
import { useSceneContext } from '../Scene.context'
import { framing } from '../framing/framing'
import './encounter-ui.css'

export function EncounterUiLayer() {
  const { gameState, popover, interaction } = useGlobalState()
  const nodes = gameState.scene(useSceneContext()).nodes
  const [renderedId, setRenderedId] = createSignal<string>()
  const [reduced, setReduced] = createSignal(false)
  const [rect, setRect] = createSignal<DOMRect>()
  let anchor!: HTMLSpanElement

  onMount(() => {
    const viewport = anchor.closest('[data-viewport]')
    if (!viewport) return
    // Conversations happen on top of the street, never on top of the controls below it.
    const update = () => setRect(viewport.getBoundingClientRect())
    createEffect(on(framing.layout, () => requestAnimationFrame(update)))
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)

    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = () => setReduced(motion.matches)
    motion.addEventListener('change', updateMotion)
    updateMotion()
    update()
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      motion.removeEventListener('change', updateMotion)
    })
  })

  const activeId = createMemo(() => {
    const id = popover.activeNodeId()
    return id && nodes.get(id)?.collided() && !interaction.isActive() ? id : undefined
  })
  createEffect(
    on([activeId, reduced], ([id, instant]) => {
      if (id) setRenderedId(id)
      else if (instant) setRenderedId(undefined)
      else {
        const timer = setTimeout(() => setRenderedId(undefined), 160)
        onCleanup(() => clearTimeout(timer))
      }
    }),
  )

  return (
    <>
      <span hidden ref={anchor} />
      <Show when={rect()}>
        <Portal>
          <div
            data-encounter-ui
            data-surface="scenery"
            style={{
              left: `${rect()!.left}px`,
              top: `${rect()!.top}px`,
              width: `${rect()!.width}px`,
              height: `${rect()!.height}px`,
            }}
          >
            <Show when={renderedId()} keyed>
              {(id) => {
                const slot = () => {
                  const slots = nodes.slots[id]
                  return slots?.talk ?? slots?.helper ?? slots?.hint
                }
                const node = nodes.get(id)!
                const active = () => activeId() === id
                return (
                  <Show when={slot()}>
                    <InteractiveNodeContext.Provider value={{ id, node }}>
                      <EncounterUiContext.Provider value={{ active, reduced }}>
                        <div classList={{ lit: active() }} inert={!active()}>
                          <Dynamic component={slot()?.component} />
                        </div>
                      </EncounterUiContext.Provider>
                    </InteractiveNodeContext.Provider>
                  </Show>
                )
              }}
            </Show>
          </div>
        </Portal>
      </Show>
    </>
  )
}
