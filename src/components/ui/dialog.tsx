import { Button } from '@/components/ui/button'
import type { SurfaceType } from '@/components/ui/card'
import { Dialog as DialogPrimitive } from '@msviderok/base-ui-solid/dialog'
import { cn } from 'cn'
import { createContext, mergeProps, splitProps, useContext, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

const dialogVariants = tv({
  slots: {
    overlay:
      'fixed inset-0 isolate z-(--z-modal) bg-glass-black/50 duration-150 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
    content:
      'z-(--z-modal) flex flex-col gap-6 rounded-lg border border-border bg-card p-6 text-card-foreground shadow-lg duration-150 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
    header: 'flex items-center justify-between gap-4',
    footer: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
    title: 'text-base font-semibold text-foreground',
    description:
      'text-sm/relaxed text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
  },
  variants: {
    variant: {
      default: {
        content: 'fixed top-1/2 left-1/2 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2',
      },
      scenery: {
        overlay: 'fixed -inset-100 z-2',
        content:
          'h-[min(800px,calc(100dvh/var(--scale)-2rem))] w-[min(1800px,calc(100dvw/var(--scale)-2rem))] gap-8 border-2 p-8',
      },
      'scenery-fullscreen': {
        overlay: 'fixed -inset-100 z-2',
        content:
          'h-[calc(100dvh/var(--scale))] w-[calc(100dvw/var(--scale))] gap-0 rounded-none border-0 bg-transparent p-0 shadow-none',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type DialogVariants = VariantProps<typeof dialogVariants>

const DialogContext = createContext<{ variant?: DialogVariants['variant']; surface?: SurfaceType }>({
  variant: 'default',
})

function Dialog(
  props: DialogPrimitive.Root.Props &
    DialogVariants & {
      surface?: SurfaceType
      /** Block escape key and outside press dismissal (defaults to true for variant="scenery") */
      disableDismiss?: boolean
    },
) {
  const [local, rest] = splitProps(props, ['onOpenChange', 'variant', 'surface', 'disableDismiss'])
  const blockDismiss = () => local.disableDismiss ?? local.variant === 'scenery'
  return (
    <DialogContext.Provider
      value={{
        get variant() {
          return local.variant ?? 'default'
        },
        get surface() {
          return local.surface
        },
      }}
    >
      <DialogPrimitive.Root
        data-slot="dialog"
        {...rest}
        onOpenChange={(open, e, reason) => {
          if (blockDismiss() && (reason === 'escape-key' || reason === 'outside-press')) return
          local.onOpenChange?.(open, e, reason)
        }}
      />
    </DialogContext.Provider>
  )
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay(props: DialogPrimitive.Backdrop.Props & DialogVariants) {
  const ctx = useContext(DialogContext)
  const [local, rest] = splitProps(props, ['class', 'variant'])
  const variant = () => local.variant ?? ctx.variant ?? 'default'
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      class={cn(dialogVariants({ variant: variant() }).overlay(), local.class)}
      {...rest}
    />
  )
}

function DialogContent(
  props: DialogPrimitive.Popup.Props &
    DialogVariants & {
      surface?: SurfaceType
      container?: HTMLElement | null
    },
) {
  const ctx = useContext(DialogContext)
  const [local, rest] = splitProps(props, ['class', 'variant', 'surface', 'container'])
  const variant = () => local.variant ?? ctx.variant ?? 'default'
  const surface = () => local.surface ?? ctx.surface ?? (variant() === 'scenery' ? 'paper' : 'hud')
  return (
    <DialogPrimitive.Portal data-slot="dialog-portal" container={local.container ?? undefined}>
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        data-variant={variant()}
        data-surface={surface()}
        class={cn(dialogVariants({ variant: variant() }).content(), local.class)}
        {...rest}
      />
    </DialogPrimitive.Portal>
  )
}

function DialogHeader(props: ComponentProps<'div'>) {
  const ctx = useContext(DialogContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <div
      data-slot="dialog-header"
      class={cn(dialogVariants({ variant: ctx.variant }).header(), local.class)}
      {...rest}
    />
  )
}

function DialogFooter(
  props: ComponentProps<'div'> & {
    showCloseButton?: boolean
  },
) {
  const ctx = useContext(DialogContext)
  const mergedProps = mergeProps({ showCloseButton: false }, props)
  const [local, rest] = splitProps(mergedProps, ['class', 'showCloseButton', 'children'])
  return (
    <div data-slot="dialog-footer" class={cn(dialogVariants({ variant: ctx.variant }).footer(), local.class)} {...rest}>
      {local.children}
      {local.showCloseButton && (
        <DialogPrimitive.Close render={{ component: Button, variant: 'outline' }}>Close</DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle(props: DialogPrimitive.Title.Props) {
  const ctx = useContext(DialogContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      class={cn(dialogVariants({ variant: ctx.variant }).title(), local.class)}
      {...rest}
    />
  )
}

function DialogDescription(props: DialogPrimitive.Description.Props) {
  const ctx = useContext(DialogContext)
  const [local, rest] = splitProps(props, ['class'])
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      class={cn(dialogVariants({ variant: ctx.variant }).description(), local.class)}
      {...rest}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
}
