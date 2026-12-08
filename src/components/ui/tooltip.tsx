import { defaultProps } from '@/lib/utils'
import { cn } from 'cn'
import { Tooltip as TooltipPrimitive } from '@msviderok/base-ui-solid/tooltip'
import { createContext, mergeProps, splitProps, useContext } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

const tooltipVariants = tv({
  slots: {
    popup:
      'group relative z-(--z-tooltip) inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 px-4 py-2.5 text-[13.5px] leading-snug outline-none has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-(--z-tooltip) **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
    arrow:
      'data-[side=bottom]:top-[-9px] data-[side=left]:right-[-14px] data-[side=left]:rotate-90 data-[side=right]:left-[-14px] data-[side=right]:-rotate-90 data-[side=top]:bottom-[-11px] data-[side=top]:rotate-180',
    arrowFill: 'fill-ph-pure-white',
    arrowStroke: 'stroke-ph-pure-black',
    positioner: 'isolate z-(--z-tooltip)',
  },
  variants: {
    variant: {
      default: {
        popup:
          'rounded-2xl border-[2.5px] border-b-[5px] border-ph-pure-black bg-ph-pure-white font-display font-semibold text-ph-pure-black shadow-[0_8px_18px_-6px_rgba(0,0,0,0.22)] [&_span.underline]:decoration-ph-mustard-yellow [&_span.underline]:decoration-2 [&_span.underline]:underline-offset-2',
      },
      action: { popup: 'bg-transparent' },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

type InferredTooltipVariantProps = VariantProps<typeof tooltipVariants>
const TooltipContext = createContext<{ variant: () => InferredTooltipVariantProps['variant'] }>({
  variant: () => 'default' as const,
})

function TooltipProvider(props: TooltipPrimitive.Provider.Props) {
  const mergedProps = mergeProps({ delay: 0 }, props)
  const [local, rest] = splitProps(mergedProps, ['delay'])
  return <TooltipPrimitive.Provider data-slot="tooltip-provider" delay={local.delay} {...rest} />
}

function Tooltip(props: TooltipPrimitive.Root.Props & InferredTooltipVariantProps) {
  const [local, rest] = splitProps(props, ['variant'])
  return (
    <TooltipContext.Provider value={{ variant: () => local.variant }}>
      <TooltipPrimitive.Root data-slot="tooltip" {...rest} />
    </TooltipContext.Provider>
  )
}

function TooltipTrigger(props: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipPopup(props: TooltipPrimitive.Popup.Props) {
  const ctx = useContext(TooltipContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <TooltipPrimitive.Popup
      data-slot="tooltip-content"
      data-surface={ctx.variant() === 'action' ? 'hud' : 'scenery'}
      class={cn(tooltipVariants({ variant: ctx.variant() }).popup(), local.class)}
      {...rest}
    />
  )
}

function TooltipArrow(props: TooltipPrimitive.Arrow.Props) {
  const ctx = useContext(TooltipContext)
  const styles = () => tooltipVariants({ variant: ctx.variant() })
  return (
    <TooltipPrimitive.Arrow data-slot="tooltip-arrow" {...props} class={cn(styles().arrow(), props.class)}>
      <svg width="22" height="11" viewBox="0 0 22 11" fill="none" aria-hidden="true">
        <path
          d="M2 11C5.5 9.2 8.2 5.4 10.2 1.6C11.8 5.2 14.5 8.8 19.5 11Z"
          class={styles().arrowFill()}
        />
        <path
          d="M3 10.2C6 8.4 8.4 5 10.2 1.6C11.8 5 14.2 8.2 18.6 10.2"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          class={styles().arrowStroke()}
        />
      </svg>
    </TooltipPrimitive.Arrow>
  )
}

function TooltipPositioner(componentProps: TooltipPrimitive.Positioner.Props) {
  const props = defaultProps(componentProps, {
    align: 'start',
    alignOffset: 10,
    arrowPadding: 15,
    side: 'bottom',
    sideOffset: 10,
  })
  const [local, rest] = splitProps(props, ['class'])
  return <TooltipPrimitive.Positioner class={cn(tooltipVariants().positioner(), local.class)} {...rest} />
}

const TooltipPortal = TooltipPrimitive.Portal

export { Tooltip, TooltipArrow, TooltipPopup, TooltipPortal, TooltipPositioner, TooltipProvider, TooltipTrigger }
