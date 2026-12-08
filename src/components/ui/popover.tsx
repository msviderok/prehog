import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { cn } from 'cn'
import { Show, splitProps, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { PopoverArrowIcon, SceneryPopoverArrowIcon } from '../PopoverArrow'
import type { SurfaceType } from './card'

export const popoverVariants = tv({
  slots: {
    popup:
      'group z-(--z-popover) origin-(--transform-origin) rounded-base p-4 transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 data-closed:opacity-0',
    arrow:
      'data-[side=bottom]:top-[calc(-9px+var(--arrow-offset))] data-[side=left]:right-[calc(-14px+var(--arrow-offset))] data-[side=left]:rotate-90 data-[side=right]:left-[calc(-14px+var(--arrow-offset))] data-[side=right]:-rotate-90 data-[side=top]:bottom-[calc(-9px+var(--arrow-offset))] data-[side=top]:rotate-180',
    arrowIcon: '*:nth-[1]:fill-popover *:nth-[2]:fill-(--bc) *:nth-[3]:fill-(--bc)',
  },
  variants: {
    variant: {
      default: {
        popup:
          'border border-border bg-popover text-popover-foreground shadow-md [--arrow-offset:1px] [--bc:var(--border)]',
        arrowIcon: '*:nth-[1]:fill-popover *:nth-[2]:fill-(--bc) *:nth-[3]:fill-(--bc)',
      },
      scenery: {
        popup:
          'pointer-events-auto relative flex max-w-[420px] flex-col gap-3 rounded-lg border-[3px] border-ph-pure-black bg-notebook-bg p-4 pt-5 text-foreground shadow-[6px_6px_0_var(--ph-pure-black)] notebook delay-75 animate-pulseY [--arrow-offset:-2px] [--bc:var(--ph-pure-black)]',
        arrow:
          'data-[side=bottom]:top-[-12px] data-[side=left]:right-[-18px] data-[side=left]:rotate-90 data-[side=right]:left-[-18px] data-[side=right]:-rotate-90 data-[side=top]:bottom-[-12px] data-[side=top]:rotate-180',
        arrowIcon: 'drop-shadow-none',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type PopoverVariants = VariantProps<typeof popoverVariants>

export function Popover(props: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

export function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

export function PopoverPopup(props: PopoverPrimitive.Popup.Props & PopoverVariants & { surface?: SurfaceType }) {
  const [local, rest] = splitProps(props, ['class', 'variant', 'surface'])
  const variant = () => local.variant ?? 'default'
  const surface = () => local.surface ?? (variant() === 'scenery' ? 'scenery' : 'hud')
  return (
    <PopoverPrimitive.Popup
      data-slot="popover-content"
      data-variant={variant()}
      data-surface={surface()}
      class={cn(popoverVariants({ variant: variant() }).popup(), local.class)}
      {...rest}
    />
  )
}

export function PopoverContent(props: PopoverPrimitive.Popup.Props & PopoverVariants & { surface?: SurfaceType }) {
  const [local, rest] = splitProps(props, ['class', 'variant', 'surface'])
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        class="isolate z-(--z-popover)"
        align="start"
        side="bottom"
        arrowPadding={15}
        alignOffset={10}
        sideOffset={10}
      >
        <PopoverPopup variant={local.variant} surface={local.surface} class={local.class} {...rest} />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

export function PopoverHeader(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="popover-header"
      class={cn(
        'flex flex-col gap-1',
        'group-data-[variant=scenery]:[&_[data-slot=separator]]:hidden',
        'group-data-[variant=scenery]:-mt-9 group-data-[variant=scenery]:mb-0.5 group-data-[variant=scenery]:w-fit group-data-[variant=scenery]:-rotate-1 group-data-[variant=scenery]:rounded-md group-data-[variant=scenery]:border-[3px] group-data-[variant=scenery]:border-ph-pure-black group-data-[variant=scenery]:bg-ph-mustard-yellow group-data-[variant=scenery]:px-3.5 group-data-[variant=scenery]:py-1 group-data-[variant=scenery]:shadow-[2px_2px_0_var(--ph-pure-black)]',
        local.class,
      )}
      {...rest}
    />
  )
}

export function PopoverFooter(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="popover-footer"
      class={cn(
        'mt-1 flex items-center justify-between gap-2 text-base group-data-[variant=scenery]:border-t-2 group-data-[variant=scenery]:border-dashed group-data-[variant=scenery]:border-ph-pure-black/25 group-data-[variant=scenery]:pt-3',
        local.class,
      )}
      {...rest}
    />
  )
}

export function PopoverArrow(props: ComponentProps<'div'> & PopoverVariants) {
  const [local, rest] = splitProps(props, ['class', 'variant'])
  const variant = () => local.variant ?? 'default'
  const styles = () => popoverVariants({ variant: variant() })
  return (
    <PopoverPrimitive.Arrow data-slot="popover-arrow" {...rest} class={cn(styles().arrow(), local.class)}>
      <Show when={variant() === 'scenery'} fallback={<PopoverArrowIcon class={cn(styles().arrowIcon())} />}>
        <SceneryPopoverArrowIcon class={cn(styles().arrowIcon())} />
      </Show>
    </PopoverPrimitive.Arrow>
  )
}

export function PopoverAction(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="popover-action" class={cn('text-base', local.class)} {...rest} />
}

export function PopoverTitle(props: PopoverPrimitive.Title.Props) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      class={cn(
        'font-display text-2xl leading-tight font-extrabold tracking-tight text-foreground group-data-[variant=scenery]:text-ph-pure-black',
        local.class,
      )}
      {...rest}
    />
  )
}

export function PopoverDescription(props: PopoverPrimitive.Description.Props) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      class={cn('text-base leading-relaxed text-foreground/90 [&_p+p]:mt-2', local.class)}
      {...rest}
    />
  )
}
