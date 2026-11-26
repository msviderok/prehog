import { Button } from '@/components/ui/button'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { Dialog as DialogPrimitive } from '@msviderok/base-ui-solid/dialog'
import { cn } from 'cn'
import { mergeProps, splitProps, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

const dialogVariants = tv({
  slots: {
    overlay: `fixed -inset-100 isolate z-2 bg-glass-black/50 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0`,
    content: `flex h-[min(800px,calc(100dvh/var(--scale)-2rem))] w-[min(1800px,calc(100dvw/var(--scale)-2rem))] flex-col gap-8 rounded-lg bg-shade-ph-light-beige/10 p-8 shadow-lg duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95`,
    header: 'flex flex-col gap-1',
    footer: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
    title: 'text-sm font-medium',
    description:
      'text-xs/relaxed text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
  },
  variants: {
    variant: {
      default: {},
      scenery: {},
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type DialogVariants = VariantProps<typeof dialogVariants>

function Dialog(props: DialogPrimitive.Root.Props) {
  const [local, rest] = splitProps(props, ['onOpenChange'])
  return (
    <DialogPrimitive.Root
      data-slot="dialog"
      {...rest}
      onOpenChange={(open, e, reason) => {
        if (reason === 'escape-key') return
        if (reason === 'outside-press') return
        local.onOpenChange?.(open, e, reason)
      }}
    />
  )
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay(props: DialogPrimitive.Backdrop.Props) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      class={cn(dialogVariants().overlay(), local.class)}
      {...rest}
    />
  )
}

function DialogContent(props: DialogPrimitive.Popup.Props) {
  const [local, rest] = splitProps(props, ['class'])
  const { scene } = useGlobalState()
  return (
    <DialogPrimitive.Portal data-slot="dialog-portal" container={scene.viewportRef()}>
      <DialogPrimitive.Popup data-slot="dialog-content" class={cn(dialogVariants().content(), local.class)} {...rest} />
    </DialogPrimitive.Portal>
  )
}

function DialogHeader(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="dialog-header" class={cn(dialogVariants().header(), local.class)} {...rest} />
}

function DialogFooter(
  props: ComponentProps<'div'> & {
    showCloseButton?: boolean
  },
) {
  const mergedProps = mergeProps({ showCloseButton: false }, props)
  const [local, rest] = splitProps(mergedProps, ['class', 'showCloseButton', 'children'])
  return (
    <div data-slot="dialog-footer" class={cn(dialogVariants().footer(), local.class)} {...rest}>
      {local.children}
      {local.showCloseButton && (
        <DialogPrimitive.Close render={{ component: Button, variant: 'outline' }}>Close</DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle(props: DialogPrimitive.Title.Props) {
  const [local, rest] = splitProps(props, ['class'])
  return <DialogPrimitive.Title data-slot="dialog-title" class={cn(dialogVariants().title(), local.class)} {...rest} />
}

function DialogDescription(props: DialogPrimitive.Description.Props) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      class={cn(dialogVariants().description(), local.class)}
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
