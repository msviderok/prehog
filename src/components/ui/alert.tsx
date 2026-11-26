import { createContext, splitProps, useContext, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

import { cn } from 'cn'

const alertVariants = tv({
  slots: {
    base: "group/alert relative grid w-full gap-0.5 rounded-lg border px-2 py-1.5 text-left text-xs/relaxed has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-1.5 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-3.5",
    title:
      'font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
    description:
      'text-xs/relaxed text-balance text-muted-foreground md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4',
    action: 'absolute top-1.5 right-2',
  },
  variants: {
    variant: {
      default: { base: 'bg-card text-card-foreground' },
      destructive: {
        base: 'bg-card text-destructive *:[svg]:text-current',
        description: 'text-destructive/90',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

type AlertVariants = VariantProps<typeof alertVariants>
const AlertContext = createContext<AlertVariants>({})

function Alert(props: ComponentProps<'div'> & AlertVariants) {
  const [local, rest] = splitProps(props, ['class', 'variant'])
  return (
    <AlertContext.Provider
      value={{
        get variant() {
          return local.variant
        },
      }}
    >
      <div
        data-slot="alert"
        role="alert"
        class={cn(alertVariants({ variant: local.variant }).base(), local.class)}
        {...rest}
      />
    </AlertContext.Provider>
  )
}

function AlertTitle(props: ComponentProps<'div'>) {
  const ctx = useContext(AlertContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div data-slot="alert-title" class={cn(alertVariants({ variant: ctx.variant }).title(), local.class)} {...rest} />
  )
}

function AlertDescription(props: ComponentProps<'div'>) {
  const ctx = useContext(AlertContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="alert-description"
      class={cn(alertVariants({ variant: ctx.variant }).description(), local.class)}
      {...rest}
    />
  )
}

function AlertAction(props: ComponentProps<'div'>) {
  const ctx = useContext(AlertContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div data-slot="alert-action" class={cn(alertVariants({ variant: ctx.variant }).action(), local.class)} {...rest} />
  )
}

export { Alert, AlertAction, AlertDescription, AlertTitle }
