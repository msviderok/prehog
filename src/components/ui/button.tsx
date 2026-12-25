import { defaultProps } from '@/lib/utils'
import { cn } from 'cn'
import { splitProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { Button as ButtonPrimitive } from './button-primitive'

export const buttonVariants = tv({
  base: cn(
    'relative isolate inline-flex origin-center cursor-pointer items-center justify-center rounded-base font-medium whitespace-nowrap transition-[transform,opacity,background-color,border-color,color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 disabled:*:pointer-events-none aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-150 [&_svg]:ease-out',
  ),

  variants: {
    variant: {
      default:
        'border border-border bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80 motion-safe:active:scale-[0.98]',
      outline:
        'border border-border bg-card text-card-foreground hover:bg-surface-hover active:bg-surface-pressed motion-safe:active:scale-[0.98]',
      ghost:
        'border border-transparent bg-transparent text-foreground hover:bg-surface-hover active:bg-surface-pressed motion-safe:active:scale-[0.98]',
      plain:
        'border-0 bg-transparent text-foreground shadow-none hover:bg-surface-hover active:bg-surface-pressed motion-safe:active:scale-[0.98]',
      destructive:
        'border border-border bg-destructive text-destructive-foreground hover:bg-destructive-hover active:bg-destructive-pressed motion-safe:active:scale-[0.98]',
      keycap: cn(
        'border-2 border-ph-pure-black bg-notebook-bg font-display text-ph-pure-black shadow-ph-pure-black will-change-[transform,colors] hover:bg-ph-light-beige aria-disabled:bg-ph-light-beige/70 aria-disabled:text-ph-pure-black/45 aria-disabled:opacity-100 aria-disabled:shadow-ph-pure-black/35 not-disabled:not-aria-expanded:hover:[&_svg]:scale-90 not-disabled:hover:active:[&_svg]:scale-80 aria-expanded:[&_svg]:scale-85',
        // oxfmt-ignore
        `
        [box-shadow:0_var(--boxShadowY-dynamic)_0_0_var(--tw-shadow-color)]
        [--boxShadowY-dynamic:var(--s)]
        [--s:3px]
        hover:[--boxShadowY-dynamic:2px]
        active:translate-y-(--s)
        active:[--boxShadowY-dynamic:0px]
        aria-disabled:translate-y-0!
        aria-disabled:inset-shadow-[0_1px_2px_0_rgb(0_0_0/0.06)]
        aria-disabled:[--boxShadowY-dynamic:var(--s)]!
        data-[pressed=true]:translate-y-(--s)
        data-[pressed=true]:[--boxShadowY-dynamic:0]
        `,
      ),
    },
    size: {
      xs: 'h-6 gap-1 px-2 text-xs [&_svg]:size-3.5',
      sm: 'h-8 gap-1.5 px-2.5 text-xs [&_svg]:size-4',
      md: 'h-9 gap-2 px-3 text-sm [&_svg]:size-4',
      default: 'h-9 gap-2 px-3.5 text-sm [&_svg]:size-4',
      lg: 'h-10 gap-2 px-4 text-base [&_svg]:size-5',
      'icon-xs':
        "size-6 p-0 [&_svg]:size-3.5 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-2.5 [@media(pointer:coarse)]:after:content-['']",
      'icon-sm':
        "size-7 p-0 [&_svg]:size-4 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-2 [@media(pointer:coarse)]:after:content-['']",
      icon: "size-9 p-0 [&_svg]:size-4 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1 [@media(pointer:coarse)]:after:content-['']",
      keycap: 'h-12 min-w-12 gap-2 px-3.5 text-2xl font-bold [&_svg]:size-5',
      'keycap-sm': 'h-10 min-w-10 p-1 text-lg font-bold [&_svg]:size-4',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
})

export type ExtraButtonProps = VariantProps<typeof buttonVariants>

export type ButtonProps = ButtonPrimitive.Props & ExtraButtonProps

export function Button(componentProps: ButtonProps) {
  const props = defaultProps(componentProps, { variant: 'default' as const, size: 'default' as const })
  const [local, rest] = splitProps(props, ['class', 'size', 'variant'])
  return <ButtonPrimitive data-slot="button" class={cn(buttonVariants(local))} {...rest} />
}
