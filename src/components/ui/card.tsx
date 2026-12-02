import { cn } from 'cn'
import { XIcon } from 'lucide-solid'
import { createContext, splitProps, useContext, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { Button } from './button'

export type SurfaceType = 'hud' | 'paper' | 'notebook' | 'scenery'

const cardVariants = tv({
  slots: {
    base: 'group/card overflow-hidden rounded-base border border-border bg-card text-sm text-card-foreground has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 *:[img:first-child]:rounded-t-base *:[img:last-child]:rounded-b-base',
    header:
      'group/card-header @container/card-header grid auto-rows-min items-center gap-1 rounded-t-base border-b border-border px-3 py-2 select-none has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]',
    title: 'text-sm leading-none font-medium text-card-foreground',
    caption: 'font-semibold',
    description: 'text-sm text-muted-foreground',
    action: 'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
    content: 'min-h-0 text-sm text-card-foreground',
    footer: 'flex items-center rounded-b-base border-t border-border p-3',
  },
  variants: {
    variant: {
      default: { base: 'flex flex-col' },
      scenery: {
        base: 'flex flex-col gap-4 rounded-lg border-2 p-4 shadow-md',
        header: 'gap-4 border-b-0 p-0',
        title: 'font-display text-4xl text-card-foreground',
        caption: 'font-display text-2xl text-ph-warm-red',
        content: 'flex items-start gap-4 text-xl text-card-foreground',
      },
    },
    surface: {
      hud: {},
      paper: {
        base: 'border-2 border-border bg-card shadow-sm',
      },
      notebook: {
        base: 'border-2 border-border bg-card shadow-sm notebook',
      },
      scenery: {
        base: 'border-2 border-border bg-card backdrop-blur-xs',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
    surface: 'hud',
  },
})

const CardContext = createContext<VariantProps<typeof cardVariants>>(cardVariants.defaultVariants)

export type CardProps = ComponentProps<'div'> & VariantProps<typeof cardVariants>

function Card(props: CardProps) {
  const [local, ctx, rest] = splitProps(props, ['class'], ['variant', 'surface'])
  return (
    <CardContext.Provider value={ctx}>
      <div
        data-slot="card"
        data-variant={ctx.variant ?? 'default'}
        data-surface={ctx.surface ?? 'hud'}
        class={cn(cardVariants(ctx).base(), local.class)}
        {...rest}
      />
    </CardContext.Provider>
  )
}

function CardHeader(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="card-header"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).header(), local.class)}
      {...rest}
    />
  )
}

function CardTitle(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="card-title"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).title(), local.class)}
      {...rest}
    />
  )
}

function CardCaption(props: ComponentProps<'span'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <span
      data-slot="card-caption"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).caption(), local.class)}
      {...rest}
    />
  )
}

function CardDescription(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="card-description"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).description(), local.class)}
      {...rest}
    />
  )
}

function CardAction(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="card-action"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).action(), local.class)}
      {...rest}
    />
  )
}

function CardCloseAction(componentProps: ComponentProps<'div'> & { onClose?: () => void }) {
  const [local, rest] = splitProps(componentProps, ['onClose', 'onClick'])
  return (
    <CardAction data-no-drag="true" {...rest}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close"
        class="hover:[&_svg]:rotate-90 focus-visible:[&_svg]:rotate-90"
        onClick={(e) => {
          local.onClose?.()
          if (typeof local.onClick === 'function') local.onClick(e as any)
        }}
      >
        <XIcon />
      </Button>
    </CardAction>
  )
}

function CardContent(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="card-content"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).content(), local.class)}
      {...rest}
    />
  )
}

function CardFooter(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="card-footer"
      class={cn(cardVariants({ variant: ctx.variant, surface: ctx.surface }).footer(), local.class)}
      {...rest}
    />
  )
}

export {
  Card,
  CardAction,
  CardCaption,
  CardCloseAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
}
