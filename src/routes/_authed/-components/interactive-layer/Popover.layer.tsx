import { SceneryPopoverArrowIcon } from '@/components/PopoverArrow'
import { popoverVariants } from '@/components/ui/popover'
import { clamp } from '@/lib/utils'
import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { cn } from 'cn'
import { createEffect, createMemo, createSignal, on, onCleanup, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'

type Side = 'top' | 'bottom' | 'left' | 'right'

const GLIDE_DURATION_MS = 180
const CONTENT_CROSSFADE_MS = 100

function normalizeSide(side: PopoverPrimitive.Positioner.Props['side']): Side {
  if (side === 'top' || side === 'bottom' || side === 'left' || side === 'right') return side
  if (side === 'inline-start') return 'left'
  if (side === 'inline-end') return 'right'
  return 'bottom'
}

export function PopoverLayer() {
  const { gameState, scene, player, popover, interaction } = useGlobalState()
  const sceneName = useSceneContext()
  const activeId = createMemo(() => popover.activeNodeId() ?? popover.prevActiveNodeId())

  const currentlyRenderedElement = createMemo(() => {
    const id = activeId()
    const node = id ? gameState.scene(sceneName).nodes.get(id) : undefined
    return node?.type === 'popover' ? node : undefined
  })

  const content = createMemo(() => {
    const id = activeId()
    return id ? gameState.scene(sceneName).nodes.slots[id]?.popoverContent?.component : undefined
  })

  const backdropVariant = createMemo(() => {
    const el = currentlyRenderedElement()
    if (!el?.collided()) return undefined
    return el.status() === 'interacting' ? 'engaged' : 'collided'
  })

  const activeSide = createMemo<Side>(() => normalizeSide(currentlyRenderedElement()?.data.popover.positioner.side))

  const sceneryStyles = popoverVariants({ variant: 'scenery' })

  let positionerEl: HTMLDivElement | undefined
  const [popupEl, setPopupEl] = createSignal<HTMLDivElement>()
  let arrowEl: HTMLDivElement | undefined
  let contentWrapperEl: HTMLDivElement | undefined

  let hasRenderedPosition = false
  let lastRenderedX = 0
  let lastRenderedY = 0

  let isGliding = false
  let glideStartTime = 0
  let glideOffsetX = 0
  let glideOffsetY = 0
  let crossfadeAnim: Animation | undefined

  function computeTarget(el: NonNullable<ReturnType<typeof currentlyRenderedElement>>) {
    const popup = popupEl()
    if (!scene.ref || !popup) return null
    const sceneCache = gameState.scene(sceneName)
    const popupW = popup.offsetWidth
    const popupH = popup.offsetHeight
    if (popupW === 0 || popupH === 0) return null

    const sceneRect = scene.ref.getBoundingClientRect()
    const scale = scene.ref.offsetWidth > 0 ? sceneRect.width / scene.ref.offsetWidth : 1

    const anchorSceneX = (el.data.popover.anchorX ?? 0) * sceneCache.static.worldUnitX - Math.round(scene.tx)
    const anchorSceneY = (el.data.popover.anchorY ?? 0) * sceneCache.static.worldUnitY
    const anchorX = sceneRect.left + anchorSceneX * scale
    const anchorY = sceneRect.top + anchorSceneY * scale

    const pos = el.data.popover.positioner
    const side = normalizeSide(pos.side)
    const align = pos.align ?? 'center'
    const sideOffset = typeof pos.sideOffset === 'number' ? pos.sideOffset : 0
    const alignOffset = typeof pos.alignOffset === 'number' ? pos.alignOffset : 0
    const collisionPadding = typeof pos.collisionPadding === 'number' ? pos.collisionPadding : 24
    const arrowPadding = typeof pos.arrowPadding === 'number' ? pos.arrowPadding : 52

    let idealX = 0
    let idealY = 0

    if (side === 'top' || side === 'bottom') {
      idealY = side === 'top' ? anchorY - popupH - sideOffset : anchorY + sideOffset
      if (align === 'start') idealX = anchorX + alignOffset
      else if (align === 'end') idealX = anchorX - popupW + alignOffset
      else idealX = anchorX - popupW / 2 + alignOffset
    } else {
      idealX = side === 'left' ? anchorX - popupW - sideOffset : anchorX + sideOffset
      if (align === 'start') idealY = anchorY + alignOffset
      else if (align === 'end') idealY = anchorY - popupH + alignOffset
      else idealY = anchorY - popupH / 2 + alignOffset
    }

    const viewportEl = scene.ref.closest('[data-viewport]')
    const vpRect = viewportEl?.getBoundingClientRect()
    const viewLeft = Math.max(0, vpRect ? vpRect.left : 0)
    const viewRight = Math.min(window.innerWidth, vpRect ? vpRect.right : window.innerWidth)
    const viewTop = Math.max(0, vpRect ? vpRect.top : 0)
    const viewBottom = Math.min(window.innerHeight, vpRect ? vpRect.bottom : window.innerHeight)

    const minX = viewLeft + collisionPadding
    const maxX = Math.max(minX, viewRight - popupW - collisionPadding)
    const minY = viewTop + collisionPadding
    const maxY = Math.max(minY, viewBottom - popupH - collisionPadding)

    const x = clamp(minX, idealX, maxX)
    let y = clamp(minY, idealY, maxY)

    const wasHorizontallyClamped = Math.abs(x - idealX) > 1
    const playerRect = wasHorizontallyClamped ? player.ref?.getBoundingClientRect() : undefined
    if (playerRect && playerRect.width > 0 && playerRect.height > 0) {
      const gap = 16
      const overlapsX = x < playerRect.right + gap && x + popupW > playerRect.left - gap
      const overlapsY = y < playerRect.bottom + gap && y + popupH > playerRect.top - gap
      if (overlapsX && overlapsY) {
        const aboveY = playerRect.top - popupH - gap
        const belowY = playerRect.bottom + gap
        if (aboveY >= minY) {
          y = aboveY
        } else if (belowY <= maxY) {
          y = belowY
        } else {
          y = clamp(minY, aboveY, maxY)
        }
      }
    }

    return { x, y, anchorX, anchorY, side, popupW, popupH, arrowPadding }
  }

  function applyPosition(now = performance.now()) {
    if (!popover.isOpen()) return
    const el = currentlyRenderedElement()
    if (!el || !positionerEl || !popupEl()) return

    const target = computeTarget(el)
    if (!target) return

    let renderX = target.x
    let renderY = target.y

    if (isGliding) {
      const t = Math.min(1, Math.max(0, (now - glideStartTime) / GLIDE_DURATION_MS))
      if (t >= 1) {
        isGliding = false
        glideOffsetX = 0
        glideOffsetY = 0
      } else {
        const easeOut = 1 - (1 - t) * (1 - t) * (1 - t)
        const remaining = 1 - easeOut
        renderX += glideOffsetX * remaining
        renderY += glideOffsetY * remaining
      }
    }

    lastRenderedX = renderX
    lastRenderedY = renderY
    hasRenderedPosition = true

    positionerEl.style.transform = `translate3d(${Math.round(renderX)}px, ${Math.round(renderY)}px, 0)`

    if (arrowEl) {
      if (target.side === 'top' || target.side === 'bottom') {
        const effPad = Math.min(target.arrowPadding, target.popupW / 2)
        const arrowX = clamp(effPad, target.anchorX - renderX, target.popupW - effPad)
        arrowEl.style.left = `${Math.round(arrowX)}px`
        arrowEl.style.top = ''
        arrowEl.style.translate = '-50% 0'
      } else {
        const effPad = Math.min(target.arrowPadding, target.popupH / 2)
        const arrowY = clamp(effPad, target.anchorY - renderY, target.popupH - effPad)
        arrowEl.style.top = `${Math.round(arrowY)}px`
        arrowEl.style.left = ''
        arrowEl.style.translate = '0 -50%'
      }
    }
  }

  popover.updatePosition = applyPosition
  onCleanup(() => {
    if (popover.updatePosition === applyPosition) {
      popover.updatePosition = undefined
    }
    crossfadeAnim?.cancel()
  })

  // Handle open, close, and direct A -> B marker switches
  createEffect(
    on(
      () => popover.activeNodeId(),
      (nextId, prevId) => {
        if (nextId == null) {
          isGliding = false
          return
        }

        const el = currentlyRenderedElement()
        if (!el) return

        if (prevId != null && prevId !== nextId && hasRenderedPosition) {
          const target = computeTarget(el)
          if (target) {
            glideOffsetX = lastRenderedX - target.x
            glideOffsetY = lastRenderedY - target.y
            glideStartTime = performance.now()
            isGliding = true
          }
          if (contentWrapperEl) {
            crossfadeAnim?.cancel()
            crossfadeAnim = contentWrapperEl.animate([{ opacity: 0 }, { opacity: 1 }], {
              duration: CONTENT_CROSSFADE_MS,
              easing: 'ease-out',
            })
          }
        } else {
          isGliding = false
          glideOffsetX = 0
          glideOffsetY = 0
        }

        applyPosition()
      },
    ),
  )

  // Keep aligned on viewport resize or popup content size changes
  createEffect(() => {
    const el = popupEl()
    if (!el) return
    applyPosition()
    const onResize = () => applyPosition()
    window.addEventListener('resize', onResize)
    const ro = new ResizeObserver(() => applyPosition())
    ro.observe(el)
    onCleanup(() => {
      window.removeEventListener('resize', onResize)
      ro.disconnect()
    })
  })

  return (
    <>
      <PopoverPrimitive.Backdrop
        data-slot="popover-backdrop"
        data-variant={backdropVariant()}
        class="fixed -inset-100 z-1 bg-black opacity-0 transition-opacity ease-in-out data-starting-style:opacity-0 data-closed:opacity-0 data-[variant=collided]:opacity-30 data-[variant=engaged]:opacity-50"
      />

      <PopoverPrimitive.Portal keepMounted>
        <div class="pointer-events-none fixed inset-0 z-(--z-popover)">
          <div class="absolute top-0 left-0 size-full">
            <Show when={currentlyRenderedElement()}>
              {(el) => (
                <div
                  ref={positionerEl}
                  data-slot="popover-positioner"
                  class={cn(
                    'pointer-events-none absolute top-0 left-0 isolate z-(--z-popover) will-change-transform',
                    el().data.popover.positioner.class,
                  )}
                >
                  <div
                    ref={setPopupEl}
                    data-slot="popover-content"
                    data-variant="scenery"
                    data-surface="scenery"
                    data-open={popover.isOpen() ? '' : undefined}
                    data-closed={!popover.isOpen() ? '' : undefined}
                    class={cn(
                      sceneryStyles.popup(),
                      !popover.isOpen() && 'pointer-events-none scale-95 opacity-0',
                      interaction.isActive() && 'quick-hide',
                      content() == null && 'hidden',
                    )}
                  >
                    <div
                      ref={arrowEl}
                      data-slot="popover-arrow"
                      data-side={activeSide()}
                      class={cn('pointer-events-none absolute', sceneryStyles.arrow())}
                    >
                      <SceneryPopoverArrowIcon class={cn(sceneryStyles.arrowIcon())} />
                    </div>
                    <div ref={contentWrapperEl}>
                      <Show when={content()}>{(c) => <Dynamic component={c()} />}</Show>
                    </div>
                  </div>
                </div>
              )}
            </Show>
          </div>
        </div>
      </PopoverPrimitive.Portal>
    </>
  )
}
