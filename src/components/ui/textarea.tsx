import { cn } from 'cn'
import { splitProps, type ComponentProps } from 'solid-js'

function Textarea(props: ComponentProps<'textarea'>) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <textarea
      data-slot="textarea"
      class={cn(
        'flex field-sizing-content min-h-16 w-full resize-none rounded-base border border-border bg-input/25 px-2.5 py-2 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30',
        local.class,
      )}
      {...rest}
    />
  )
}

export { Textarea }
