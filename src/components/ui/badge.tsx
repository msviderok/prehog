import { mergeProps as mergeBaseUiProps } from '@msviderok/base-ui-solid/merge-props'
import { useRender } from '@msviderok/base-ui-solid/use-render'
import { mergeProps, splitProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

import { cn } from 'cn'

const badgeVariants = tv({
  base: 'group/badge inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!',
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/80',
      secondary: 'bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80',
      destructive:
        'bg-destructive text-destructive-foreground [a]:hover:bg-destructive-hover',
      warning: 'bg-status-warning/20 text-status-warning',
      info: 'bg-status-info/20 text-status-info',
      outline: 'border-border bg-input/25 text-foreground [a]:hover:bg-surface-hover',
      ghost: 'hover:bg-surface-hover hover:text-foreground',
      link: 'text-primary underline-offset-4 hover:underline',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

function Badge(props: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  const mergedProps = mergeProps({ variant: 'default' as const }, props)
  const [local, rest] = splitProps(mergedProps, ['class', 'variant', 'render'])
  return useRender({
    props: mergeBaseUiProps<'span'>(
      {
        class: cn(badgeVariants({ variant: local.variant }), local.class),
      },
      rest,
    ),
    render: local.render ?? 'span',
    state: {
      slot: 'badge',
      variant: local.variant,
    },
  })()
}

export { Badge, badgeVariants }
