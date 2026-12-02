import { Separator as SeparatorPrimitive } from '@msviderok/base-ui-solid/separator'
import { cn } from 'cn'
import { mergeProps, splitProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

const separatorVariants = tv({
  base: 'shrink-0 bg-border group-data-[slot=card-header]/card-header:h-2/3 group-data-[slot=card-header]/card-header:self-center data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch',
  variants: {
    variant: {
      default: 'data-horizontal:h-0.5',
      thick: 'data-horizontal:h-0.75',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

function Separator(props: SeparatorPrimitive.Props & VariantProps<typeof separatorVariants>) {
  const mergedProps = mergeProps({ orientation: 'horizontal' as const }, props)
  const [local, rest] = splitProps(mergedProps, ['class', 'orientation', 'variant'])
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={local.orientation}
      class={cn(separatorVariants({ variant: local.variant }), local.class)}
      {...rest}
    />
  )
}

export { Separator }
