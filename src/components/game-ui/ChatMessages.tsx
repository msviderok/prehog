import { api } from '@/convex/api'
import type { Doc, Id } from '@/convex/dataModel'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useQuery } from 'convex-solidjs'
import { formatDate, isToday } from 'date-fns'
import { PhoneIcon, PhoneIncomingIcon, PhoneMissedIcon, PhoneOutgoingIcon } from 'lucide-solid'
import { createEffect, createMemo, For, on, onCleanup, onMount, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { linkify } from './linkify'
import { seenMessages } from './seenMessages'

/** `visible` is whether somebody can read it right now. Then its messages are not new anymore. */
export function ChatMessages(props: { chatId: Id<'chats'>; visible: boolean }) {
  let list!: HTMLDivElement
  /** Reading older messages: new ones must not pull them away. */
  let atEnd = true
  const currentUser = useCurrentUser()
  const { data: messages } = useQuery(api.chats.messages, () => ({ chatId: props.chatId }))
  const last = createMemo(() => messages()?.at(-1))

  const toEnd = () => (list.scrollTop = list.scrollHeight)
  createEffect(
    on(
      () => last()?._id,
      () => {
        if (atEnd || last()?.userId === currentUser()?._id) toEnd()
      },
    ),
  )
  createEffect(() => {
    if (props.visible) seenMessages.mark(props.chatId, last() ?? null)
  })
  // The keyboard of a phone and a growing field both make the list shorter.
  onMount(() => {
    const observer = new ResizeObserver(() => atEnd && toEnd())
    observer.observe(list)
    onCleanup(() => observer.disconnect())
  })

  return (
    <div
      ref={list}
      class="messages"
      data-scroller
      data-key="messages"
      role="log"
      aria-label="Messages"
      tabindex="0"
      onScroll={() => (atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40)}
    >
      <For
        each={messages()}
        fallback={
          <Show when={messages()}>
            <p class="empty">No messages yet. Say hi!</p>
          </Show>
        }
      >
        {(message) => <Message message={message} mine={message.userId === currentUser()?._id} />}
      </For>
    </div>
  )
}

function Message(props: { message: Doc<'chat_messages'>; mine: boolean }) {
  const sentAt = () => new Date(props.message._creationTime)
  return (
    <div class="message" data-whos={props.mine ? 'mine' : 'their'} data-type={props.message.type}>
      <p>
        <Show when={props.message.type === 'dm' && props.message.body} fallback={<Call {...props} />}>
          {(body) => (
            <For each={linkify(body() as string)}>
              {(part) => (
                <Show when={part.href} fallback={part.text}>
                  <a href={part.href} target="_blank" rel="noopener noreferrer">
                    {part.text}
                  </a>
                </Show>
              )}
            </For>
          )}
        </Show>
      </p>
      <time datetime={sentAt().toISOString()}>{formatDate(sentAt(), isToday(sentAt()) ? 'HH:mm' : 'MM/dd HH:mm')}</time>
    </div>
  )
}

function Call(props: { message: Doc<'chat_messages'>; mine: boolean }) {
  const body = () => (props.message as Extract<Doc<'chat_messages'>, { type: 'system' }>).body
  const icon = () => {
    if (body().status === 'declined') return PhoneMissedIcon
    return props.mine ? PhoneOutgoingIcon : PhoneIncomingIcon
  }
  return (
    <>
      <Dynamic component={icon()} aria-hidden="true" /> {describeCall(body())}
    </>
  )
}

function describeCall(body: Extract<Doc<'chat_messages'>, { type: 'system' }>['body']) {
  return body.status === 'declined' ? 'Call declined' : `Call ended after ${body.duration}`
}

/** One line for the list of chats. */
export function MessagePreview(props: { message: Doc<'chat_messages'>; mine: boolean }) {
  return (
    <>
      <Show when={props.mine}>
        <b>You: </b>
      </Show>
      <Show when={props.message.type === 'system'}>
        <PhoneIcon aria-hidden="true" />{' '}
      </Show>
      {props.message.type === 'dm' ? props.message.body : describeCall(props.message.body)}
    </>
  )
}
