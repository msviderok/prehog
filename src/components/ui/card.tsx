import { cn } from 'cn'
import { XIcon } from 'lucide-solid'
import { createContext, Show, splitProps, useContext, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { useFloatingContext } from '../game-ui/FloatingContext'
import { Button } from './button'

const cardVariants = tv({
  slots: {
    base: 'group/card overflow-hidden rounded-lg border-2 border-input/30 bg-card text-sm text-card-foreground ring-1 ring-foreground/10 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 *:[img:first-child]:rounded-t-lg *:[img:last-child]:rounded-b-lg',
    header:
      'group/card-header @container/card-header grid auto-rows-min items-center gap-1 rounded-t-lg border-b-2 border-input/10 px-3 py-2 select-none has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]',
    title: 'text-sm leading-none font-medium',
    caption: 'font-semibold',
    description: 'text-sm text-muted-foreground',
    action: 'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
    content: 'min-h-0 text-xl text-black',
    footer: 'flex items-center rounded-b-lg border-t border-input/10 p-3',
  },
  variants: {
    variant: {
      default: { base: 'flex flex-col' },
      'rtc-panel': {
        base: 'grid h-min w-100 grid-rows-[auto_1fr_auto]',
        header: 'flex cursor-move items-center gap-2 bg-shade-card/50',
        content: 'relative flex aspect-video size-full flex-col items-center justify-center gap-2 p-0',
        footer: 'justify-center bg-shade-card/50',
      },
      'chat-panel': {
        base: 'w-[calc(100vw-1rem)] max-w-100',
        header: 'flex cursor-move items-center justify-between border-b-2 border-muted/50 py-0 pl-1',
        footer: 'p-2.5',
      },
      scenery: {
        base: 'flex flex-col gap-4 rounded-lg p-4 shadow-lg',
        header: 'gap-4',
        title: 'text-4xl text-black',
        caption: 'text-2xl text-ph-warm-red',
        content: 'flex items-start gap-4',
      },
    },
    vibe: {
      notebook: {
        base: 'bg-tint-ph-beige/85 notebook',
      },
      'clear-sheet': {
        base: 'bg-tint-ph-beige/95',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
    vibe: 'clear-sheet',
  },
})

const CardContext = createContext<VariantProps<typeof cardVariants>>(cardVariants.defaultVariants)

export type CardProps = ComponentProps<'div'> & VariantProps<typeof cardVariants>

function Card(props: CardProps) {
  const [local, ctx, rest] = splitProps(props, ['class'], ['variant', 'vibe'])
  return (
    <CardContext.Provider value={ctx}>
      <div data-slot="card" data-variant={ctx.variant} class={cn(cardVariants(ctx).base(), local.class)} {...rest} />
    </CardContext.Provider>
  )
}

function CardHeader(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class', 'ref'])
  const floatingContext = useFloatingContext()
  return (
    <div
      data-slot="card-header"
      class={cn(cardVariants({ variant: ctx.variant }).header(), local.class)}
      ref={(el) => {
        typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
        floatingContext?.handleRef(el)
      }}
      {...rest}
    />
  )
}

function CardTitle(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div data-slot="card-title" class={cn(cardVariants({ variant: ctx.variant }).title(), local.class)} {...rest} />
  )
}

function CardCaption(props: ComponentProps<'span'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <span
      data-slot="card-caption"
      class={cn(cardVariants({ variant: ctx.variant }).caption(), local.class)}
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
      class={cn(cardVariants({ variant: ctx.variant }).description(), local.class)}
      {...rest}
    />
  )
}

function CardAction(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  let ref!: HTMLDivElement
  const [local, rest] = splitProps(props, ['class', 'ref'])
  const floatingContext = useFloatingContext()

  return (
    <div
      data-slot="card-action"
      data-no-drag={!!floatingContext?.draggable && !!ref.closest('[data-slot="card-header"]')}
      class={cn(cardVariants({ variant: ctx.variant }).action(), local.class)}
      ref={(el) => {
        typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
        ref = el
      }}
      {...rest}
    />
  )
}

function CardCloseAction(componentProps: ComponentProps<'div'>) {
  return (
    <CardAction {...componentProps}>
      <Button class="hover:[&_svg]:rotate-90 focus:[&_svg]:rotate-90">
        <XIcon />
      </Button>
    </CardAction>
  )
}

function CardContent(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div data-slot="card-content" class={cn(cardVariants({ variant: ctx.variant }).content(), local.class)} {...rest} />
  )
}

function CardFooter(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class', 'children'])
  return (
    <div data-slot="card-footer" class={cn(cardVariants({ variant: ctx.variant }).footer(), local.class)} {...rest}>
      <Show when={ctx.variant === 'rtc-panel'} fallback={local.children}>
        <div class="grid auto-cols-fr grid-flow-col gap-2">{local.children}</div>
      </Show>
    </div>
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
