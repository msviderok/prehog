import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { cn } from 'cn'
import { useQuery } from 'convex-solidjs'
import { formatDate, isToday } from 'date-fns'
import { ArrowDownLeftIcon, ArrowUpRightIcon, PhoneIcon, PhoneMissedIcon } from 'lucide-solid'
import { createEffect, createMemo, For, Match, on, Show, Switch } from 'solid-js'
import { CardContent } from '../ui/card'

type MessageType = 'chat' | 'last-message'
type CallType = 'incoming' | 'outgoing'
type Whos = 'mine' | 'their'

export function ChatMessages(props: Doc<'chats'>) {
  let ref!: HTMLDivElement
  let mounted = false
  const { data: messages } = useQuery(api.chats.messages, { chatId: props._id })

  createEffect(
    on(messages, (msgs) => {
      if (mounted === false && msgs && msgs.length > 0) {
        mounted = true
        queueMicrotask(() => (ref.scrollTop = ref.scrollHeight))
      }
    }),
  )

  return (
    <CardContent
      ref={(el) => (ref = el)}
      class={cn(
        'max-h-80 min-h-80 overflow-auto py-2',
        messages() &&
          messages()!.length === 0 &&
          'relative before:absolute before:h-full before:w-full before:top-0 before:left-0 before:flex before:items-center before:justify-center before:content-["This_conversation_is_empty."] before:text-muted-foreground before:italic before:text-sm before:font-thin',
      )}
    >
      <div
        class={cn(
          'grid auto-rows-auto min-h-full gap-px *:[overflow-anchor:none]',

          // ALL messages
          '*:max-w-[80%] *:p-1.5 *:px-3 *:rounded-base *:text-foreground *:animate-in *:wrap-break-word *:[word-break:break-word] *:font-light',

          // ALL messages' main element containing an actual message
          `*:after:content-(--date)
          *:after:text-[11px]
          *:after:text-foreground/50
          *:after:font-extralight
          *:after:block
          *:after:h-0
          *:after:pb-3
          *:after:pt-0.5
          *:data-[type=system]:data-[whos=mine]:after:text-right
          *:data-[type=system]:data-[whos=their]:after:text-left
          `,

          `*:data-[type=system]:data-[whos=mine]:[&_span]:justify-end
          *:data-[type=system]:data-[whos=their]:[&_span]:justify-start`,

          /* ––– MY MESSAGES ––– */

          // all messages in a group
          `*:data-[whos=mine]:bg-chat-mine
          *:data-[whos=mine]:justify-self-end
          *:data-[whos=mine]:rounded-bl-base
          *:data-[whos=mine]:rounded-br-none`,

          // every "next" message
          `[&_[data-whos=mine]+[data-whos=mine]]:rounded-l-base
          [&_[data-whos=mine]+[data-whos=mine]]:rounded-r-none
          [&_[data-whos=mine]+[data-whos=mine]]:border-t
          [&_[data-whos=mine]+[data-whos=mine]]:border-background/30`,

          // last message in a group
          `[&_[data-whos=mine]:not(:has(+[data-whos=mine]))]:rounded-b-base
          [&_[data-whos=mine]:not(:has(+[data-whos=mine]))]:mb-2`,

          /* ––– THEIR MESSAGES ––– */

          // all messages in a group
          `*:data-[whos=their]:bg-chat-their
          *:data-[whos=their]:justify-self-start
          *:data-[whos=their]:rounded-br-base
          *:data-[whos=their]:rounded-bl-none`,

          // every "next" message
          `[&_[data-whos=their]+[data-whos=their]]:rounded-r-base
          [&_[data-whos=their]+[data-whos=their]]:rounded-l-none
          [&_[data-whos=their]+[data-whos=their]]:border-t
          [&_[data-whos=their]+[data-whos=their]]:border-background/30`,

          // last message in a group
          '[&_[data-whos=their]:not(:has(+[data-whos=their]))]:rounded-b-base',
        )}
      >
        <For each={messages()}>{(message) => <ChatMessage type="chat" message={message} />}</For>
        <div class="[overflow-anchor:auto]! h-px" />
      </div>
    </CardContent>
  )
}

export function ChatMessage(props: { type: MessageType; message: Doc<'chat_messages'> }) {
  const currentUser = useCurrentUser()
  const whos = createMemo<Whos>(() => (props.message.userId === currentUser()?._id ? 'mine' : 'their'))
  const timestamp = createMemo(() => {
    const date = isToday(props.message._creationTime)
      ? formatDate(props.message._creationTime, 'HH:mm')
      : formatDate(props.message._creationTime, 'MM/dd HH:mm')

    if (props.message.type === 'system' && props.message.body.status === 'ended') {
      return whos() === 'mine' ? `${props.message.body.duration} · ${date}` : `${date} · ${props.message.body.duration}`
    }

    return date
  })

  return (
    <div
      data-whos={whos()}
      data-variant={props.type}
      data-type={props.message.type}
      class="group"
      style={props.type === 'chat' ? { '--date': `"${timestamp()}"` } : undefined}
    >
      <Show
        when={props.type === 'chat'}
        fallback={<LastMessage whos={whos()} type={props.type} message={props.message} />}
      >
        <Show
          when={props.message.type === 'system' && props.message.body.status}
          fallback={(props.message as MessageDM).body}
        >
          {(status) => (
            <Switch>
              <Match when={status() === 'ended'}>
                <p>
                  <span class="flex gap-2 items-center relative">
                    <CallArrow callType={whos() === 'mine' ? 'outgoing' : 'incoming'} />
                    <PhoneIcon class="size-3 relative -top-0.5 text-muted-foreground" /> Call ended
                  </span>
                </p>
              </Match>

              <Match when={status() === 'declined'}>
                <p>
                  <span class="flex gap-2 items-center relative">
                    <CallArrow callType={whos() === 'mine' ? 'outgoing' : 'incoming'} />
                    <PhoneMissedIcon class="size-3 relative -top-0.5 text-muted-foreground" /> Call declined
                  </span>
                </p>
              </Match>
            </Switch>
          )}
        </Show>
      </Show>
    </div>
  )
}

function LastMessage(props: { whos: Whos; type: MessageType; message: Doc<'chat_messages'> }) {
  return (
    <div class="flex items-center gap-1">
      <Show when={props.whos === 'mine'}>
        <span class="text-status-online">You:</span>
      </Show>

      <Show when={props.message.type === 'system'}>
        <CallArrow callType={props.whos === 'mine' ? 'outgoing' : 'incoming'} />
      </Show>

      <p data-type={props.message.type} class="truncate text-muted-foreground data-[type=system]:italic">
        {props.message.type === 'dm'
          ? props.message.body
          : props.message.body.status === 'declined'
            ? 'Call declined'
            : props.message.body.status === 'ended'
              ? 'Call ended'
              : ''}
      </p>
    </div>
  )
}

function CallArrow(props: { callType: CallType }) {
  return (
    <div class="size-3">
      <Show when={props.callType === 'outgoing'} fallback={<ArrowDownLeftIcon class="size-3 text-destructive" />}>
        <ArrowUpRightIcon class="size-full text-secondary" />
      </Show>
    </div>
  )
}
