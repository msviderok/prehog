import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { cn } from 'cn'
import { splitProps, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { PopoverArrowIcon } from '../PopoverArrow'

export const popoverVariants = tv({
  slots: {
    popup:
      'group z-(--z-popover) origin-(--transform-origin) rounded-base p-4 transition-all duration-200 ease-out outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
    arrow:
      'data-[side=bottom]:top-[calc(-9px+var(--arrow-offset))] data-[side=left]:right-[calc(-14px+var(--arrow-offset))] data-[side=left]:rotate-90 data-[side=right]:left-[calc(-14px+var(--arrow-offset))] data-[side=right]:-rotate-90 data-[side=top]:bottom-[calc(-9px+var(--arrow-offset))] data-[side=top]:rotate-180',
    arrowIcon: '*:nth-[1]:fill-popover *:nth-[2]:fill-(--bc) *:nth-[3]:fill-(--bc)',
  },
  variants: {
    variant: {
      default: {
        popup: 'border border-border bg-popover text-popover-foreground shadow-md [--arrow-offset:1px] [--bc:var(--border)]',
        arrowIcon: '*:nth-[1]:fill-popover *:nth-[2]:fill-(--bc) *:nth-[3]:fill-(--bc)',
      },
      scenery: {
        popup:
          'flex flex-col gap-4 rounded-lg border-2 border-(--bc) bg-glass-ph-very-dark-cornflower-blue/5 text-ph-light-cornflower-blue delay-100 animate-pulseY [--arrow-offset:0px] [--bc:var(--ph-light-cornflower-blue)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-closed:opacity-0',
        arrowIcon:
          '*:nth-[1]:fill-glass-ph-very-dark-cornflower-blue/5 *:nth-[2]:fill-(--bc) *:nth-[3]:fill-(--bc)',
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

export function PopoverPopup(props: PopoverPrimitive.Popup.Props & PopoverVariants) {
  const [local, rest] = splitProps(props, ['class', 'variant'])
  const variant = () => local.variant ?? 'default'
  return (
    <PopoverPrimitive.Popup
      data-slot="popover-content"
      data-variant={variant()}
      data-surface={variant() === 'scenery' ? 'scenery' : 'hud'}
      class={cn(popoverVariants({ variant: variant() }).popup(), local.class)}
      {...rest}
    />
  )
}

export function PopoverContent(props: PopoverPrimitive.Popup.Props & PopoverVariants) {
  const [local, rest] = splitProps(props, ['class', 'variant'])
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
        <PopoverPopup variant={local.variant} class={local.class} {...rest} />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

export function PopoverHeader(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="popover-header"
      class={cn('flex flex-col gap-1 group-data-[variant=scenery]:gap-2', local.class)}
      {...rest}
    />
  )
}

export function PopoverFooter(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="popover-footer"
      class={cn('mt-3 flex items-center justify-between gap-1 text-base', local.class)}
      {...rest}
    />
  )
}

export function PopoverArrow(props: ComponentProps<'div'> & PopoverVariants) {
  const [local, rest] = splitProps(props, ['class', 'variant'])
  const styles = () => popoverVariants({ variant: local.variant ?? 'default' })
  return (
    <PopoverPrimitive.Arrow data-slot="popover-arrow" {...rest} class={cn(styles().arrow(), local.class)}>
      <PopoverArrowIcon class={cn(styles().arrowIcon())} />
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
      class={cn('font-display text-3xl font-medium', local.class)}
      {...rest}
    />
  )
}

export function PopoverDescription(props: PopoverPrimitive.Description.Props) {
  const [local, rest] = splitProps(props, ['class'])
  return <PopoverPrimitive.Description data-slot="popover-description" class={cn('', local.class)} {...rest} />
}
