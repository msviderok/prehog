import { defaultProps } from '@/lib/utils'
import { cn } from 'cn'
import { cva, type VariantProps } from 'class-variance-authority'
import { XIcon } from 'lucide-solid'
import { createContext, Show, splitProps, useContext, type ComponentProps } from 'solid-js'
import { useFloatingContext } from '../game-ui/FloatingContext'
import { Button } from './button'

const cardVariants = cva(
  'group/card overflow-hidden border-2 border-input/30 rounded-lg bg-card text-sm text-card-foreground ring-1 ring-foreground/10 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 *:[img:first-child]:rounded-t-lg *:[img:last-child]:rounded-b-lg',
  {
    variants: {
      variant: {
        default: 'flex flex-col',
        'rtc-panel': cn(`
          w-100 h-min grid grid-rows-[auto_1fr_auto]
          **:data-[slot=card-header]:cursor-move
          **:data-[slot=card-header]:bg-shade-card/50
          **:data-[slot=card-header]:items-center
          **:data-[slot=card-header]:flex
          **:data-[slot=card-header]:gap-2
          **:data-[slot=card-content]:p-0
          **:data-[slot=card-content]:relative
          **:data-[slot=card-content]:flex
          **:data-[slot=card-content]:flex-col
          **:data-[slot=card-content]:items-center
          **:data-[slot=card-content]:justify-center
          **:data-[slot=card-content]:size-full
          **:data-[slot=card-content]:gap-2
          **:data-[slot=card-content]:aspect-video
          **:data-[slot=card-footer]:bg-shade-card/50
          **:data-[slot=card-footer]:justify-center
          `),
        'chat-panel': cn(`
          w-[calc(100vw-1rem)] max-w-100
          **:data-[slot=card-header]:cursor-move
          **:data-[slot=card-header]:border-b-2
          **:data-[slot=card-header]:border-muted/50
          **:data-[slot=card-header]:py-0
          **:data-[slot=card-header]:flex
          **:data-[slot=card-header]:justify-between
          **:data-[slot=card-header]:items-center
          **:data-[slot=card-header]:pl-1
          **:data-[slot=card-footer]:p-2.5
          `),
        scenery: cn(`
          flex flex-col rounded-lg gap-4 p-4
          notebook bg-tint-ph-beige/80 shadow-lg
          **:data-[slot=card-header]:gap-4
          **:data-[slot=card-title]:text-4xl
          **:data-[slot=card-title]:text-black
          **:data-[slot=card-caption]:text-2xl
          **:data-[slot=card-caption]:text-ph-warm-red
          **:data-[slot=card-content]:flex
          **:data-[slot=card-content]:gap-4
          **:data-[slot=card-content]:items-start
          `),
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

const CardContext = createContext<{ variant: VariantProps<typeof cardVariants>['variant'] }>({ variant: undefined })

function Card(componentProps: ComponentProps<'div'> & VariantProps<typeof cardVariants>) {
  const props = defaultProps(componentProps, { variant: 'default' })
  const [local, rest] = splitProps(props, ['class', 'variant'])
  return (
    <CardContext.Provider
      value={{
        get variant() {
          return local.variant
        },
      }}
    >
      <div
        data-slot="card"
        data-variant={local.variant}
        class={cardVariants({ variant: local.variant, class: local.class })}
        {...rest}
      />
    </CardContext.Provider>
  )
}

function CardHeader(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class', 'ref'])
  const floatingContext = useFloatingContext()
  return (
    <div
      data-slot="card-header"
      class={cn(
        `
        group/card-header @container/card-header
        grid auto-rows-min items-center gap-1 px-3
        rounded-t-lg select-none border-input/10 border-b-2 py-2
        has-data-[slot=card-action]:grid-cols-[1fr_auto]
        has-data-[slot=card-description]:grid-rows-[auto_auto]
        `,
        local.class,
      )}
      ref={(el) => {
        typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
        floatingContext?.handleRef(el)
      }}
      {...rest}
    />
  )
}

function CardTitle(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="card-title" class={cn('leading-none font-medium text-sm', local.class)} {...rest} />
}

function CardCaption(props: ComponentProps<'span'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <span data-slot="card-caption" class={cn('font-semibold', local.class)} {...rest} />
}

function CardDescription(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="card-description" class={cn('text-sm text-muted-foreground', local.class)} {...rest} />
}

function CardAction(props: ComponentProps<'div'>) {
  let ref!: HTMLDivElement
  const [local, rest] = splitProps(props, ['class', 'ref'])
  const floatingContext = useFloatingContext()

  return (
    <div
      data-slot="card-action"
      data-no-drag={!!floatingContext?.draggable && !!ref.closest('[data-slot="card-header"]')}
      class={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', local.class)}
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
      <Button variant="plain" size="icon-xs" class="hover:[&_svg]:rotate-90 focus:[&_svg]:rotate-90">
        <XIcon />
      </Button>
    </CardAction>
  )
}

function CardContent(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="card-content" class={cn('px-3 text-black text-xl', local.class)} {...rest} />
}

function CardFooter(props: ComponentProps<'div'>) {
  const ctx = useContext(CardContext)
  const [local, rest] = splitProps(props, ['class', 'children'])
  return (
    <div
      data-slot="card-footer"
      class={cn('flex items-center rounded-b-lg border-t border-input/10 p-3', local.class)}
      {...rest}
    >
      <Show when={ctx.variant === 'rtc-panel'} fallback={local.children}>
        <div class="grid grid-flow-col auto-cols-fr gap-2">{local.children}</div>
      </Show>
    </div>
  )
}

export {
  Card,
  CardAction,
  CardCloseAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CardCaption,
}
