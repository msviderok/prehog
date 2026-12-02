import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from 'cn'
import { Show, splitProps, type JSX } from 'solid-js'

export function Prose(props: JSX.HTMLAttributes<HTMLDivElement> & { scrollable?: boolean }) {
  const [local, rest] = splitProps(props, ['class', 'scrollable'])
  return (
    <Show
      when={local.scrollable ?? true}
      fallback={<div class={cn('typeset typeset-notes text-foreground', local.class)} {...rest} />}
    >
      <ScrollArea
        class={cn('typeset typeset-notes min-h-0 self-stretch pr-4 text-foreground', local.class)}
        {...rest}
      />
    </Show>
  )
}
