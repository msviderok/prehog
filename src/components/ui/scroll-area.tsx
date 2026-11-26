import { ScrollArea as ScrollAreaPrimitive } from '@msviderok/base-ui-solid/scroll-area'
import { cn } from 'cn'
import { mergeProps, splitProps } from 'solid-js'

function ScrollArea(props: ScrollAreaPrimitive.Root.Props) {
  const [local, rest] = splitProps(props, ['class', 'children'])
  return (
    <ScrollAreaPrimitive.Root data-slot="scroll-area" class={cn('relative', local.class)} {...rest}>
      <ScrollAreaPrimitive.Viewport
        data-slot="scroll-area-viewport"
        class="size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1"
      >
        {local.children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

function ScrollBar(props: ScrollAreaPrimitive.Scrollbar.Props) {
  const mergedProps = mergeProps({ orientation: 'vertical' as const }, props)
  const [local, rest] = splitProps(mergedProps, ['class', 'orientation'])
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={local.orientation}
      orientation={local.orientation}
      class={cn(
        'flex touch-none p-px transition-colors select-none data-horizontal:h-2.5 data-horizontal:flex-col data-horizontal:border-t data-horizontal:border-t-transparent data-vertical:h-full data-vertical:w-2.5 data-vertical:border-l data-vertical:border-l-transparent',
        local.class,
      )}
      {...rest}
    >
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        class="relative flex-1 rounded-full bg-glass-ph-dark-grey transition-colors duration-100 ease-out hover:bg-glass-black active:bg-glass-black/20"
      />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { ScrollArea, ScrollBar }
