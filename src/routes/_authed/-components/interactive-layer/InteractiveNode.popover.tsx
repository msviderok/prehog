import { Tooltip, TooltipArrow, TooltipPopup, TooltipPortal, TooltipPositioner, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { createHotkey, type Hotkey } from '@tanstack/solid-hotkeys'
import { cn } from 'cn'
import { InfoIcon } from 'lucide-solid'
import { createEffect, createSignal, Show, type JSX, type ParentProps } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useInteractiveNode } from './context'
import { useSceneContext } from '../Scene.context'

export function Popover(
  props: ParentProps<{
    anchorX: number
    anchorY: number
    positionerProps: PopoverPrimitive.Positioner.Props
  }>,
) {
  const { gameState } = useGlobalState()
  const { id, node } = useInteractiveNode<'popover'>()
  const sceneName = useSceneContext()

  node.data.popover.positioner = props.positionerProps
  node.data.popover.anchorX = props.anchorX
  node.data.popover.anchorY = props.anchorY

  gameState.scene(sceneName).nodes.registerSlot(id, 'popoverContent', () => <>{props.children}</>)
  gameState.scene(sceneName).nodes.registerSlot(id, 'popoverAnchor', () => (
    <PopoverPrimitive.Trigger
      ref={node.data.popover.setAnchorRef}
      data-slot="popover-trigger"
      render="div"
      style={{
        '--node-anchor-x': `${props.anchorX}`,
        '--node-anchor-y': `${props.anchorY}`,
      }}
      class={cn(`
        absolute top-0 left-0 game-transform
        [--tx:calc(var(--scene-tx)+var(--node-anchor-x)*var(--wux))]
        [--ty:calc(var(--node-anchor-y)*var(--wuy))]
      `)}
    />
  ))

  return null
}

export function InfoTooltip(
  props: ParentProps<{
    trigger: JSX.Element
    /** @default "I" — pass `false` to disable hotkey and show the info icon */
    hotkey?: Hotkey | false
    side?: 'top' | 'bottom' | 'left' | 'right'
    class?: string
  }>,
) {
  const { popover, interaction } = useGlobalState()
  const [open, setOpen] = createSignal(false)
  const hotkey = () => (props.hotkey === false ? undefined : (props.hotkey ?? 'I'))
  const isAvailable = () => popover.isOpen() && !interaction.isActive()

  createHotkey(
    () => hotkey() ?? 'I',
    () => {
      if (!hotkey() || !isAvailable()) return
      setOpen((prev) => !prev)
    },
    () => ({
      enabled: Boolean(hotkey()) && isAvailable(),
      requireReset: true,
    }),
  )

  createEffect(() => {
    if (!isAvailable()) setOpen(false)
  })

  return (
    <Tooltip
      open={open()}
      onOpenChange={(next, _event, reason) => {
        // The click handler owns toggling. Base UI also dismisses on trigger press.
        if (reason !== 'trigger-press') setOpen(next)
      }}
    >
      <TooltipTrigger
        render="button"
        type="button"
        aria-label={props.trigger ? undefined : 'More info'}
        onClick={() => setOpen((previous) => !previous)}
        class={cn('text-ph-dark-cornflower-blue inline-flex items-baseline gap-1.5', props.class)}
      >
        <span>{props.trigger}</span>
        <Show when={hotkey()} fallback={<InfoIcon class="size-3.5 self-center" />}>
          {(key) => (
            <kbd
              aria-label={`Press ${String(key())} for info`}
              class={cn(
                'relative -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-ph-dark-cornflower-blue/55 border-b-[3px] bg-white/90 px-1.5 font-mono text-[11px] leading-none font-extrabold uppercase text-ph-very-dark-cornflower-blue shadow-[0_1px_0_rgba(0,0,0,0.2)] transition-transform duration-100 select-none',
                open() && 'translate-y-[1.5px] border-b border-ph-mustard-yellow bg-ph-mustard-yellow text-ph-very-dark-cornflower-blue shadow-none',
              )}
            >
              {String(key())}
            </kbd>
          )}
        </Show>
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipPositioner side={props.side ?? 'top'}>
          <TooltipPopup>
            <TooltipArrow />
            {props.children}
          </TooltipPopup>
        </TooltipPositioner>
      </TooltipPortal>
    </Tooltip>
  )
}
