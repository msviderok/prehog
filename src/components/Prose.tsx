import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from 'cn'
import { splitProps, type JSX } from 'solid-js'

export function Prose(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <ScrollArea
      class={cn('typeset typeset-notes min-h-0 self-stretch overflow-y-scroll pr-4 text-black', local.class)}
      {...rest}
    />
  )
}
