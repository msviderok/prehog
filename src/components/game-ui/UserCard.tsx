import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useQuery } from 'convex-solidjs'
import { differenceInCalendarDays, formatDate } from 'date-fns'
import { Show } from 'solid-js'
import { MessagePreview } from './ChatMessages'
import { seenMessages } from './seenMessages'
import { UserAvatar } from './UserAvatar'

/** Somebody in the "Chats" panel, with the last thing that was said if there is a chat. */
export function UserCard(props: { user: Doc<'users'>; chat?: Doc<'chats'> | null; onClick: () => void }) {
  return (
    <button type="button" class="person" onClick={() => props.onClick()}>
      <UserAvatar user={props.user} />
      <span class="name">{props.user.fullname}</span>
      <Show when={props.chat}>{(chat) => <LastActivity chat={chat()} user={props.user} />}</Show>
    </button>
  )
}

function LastActivity(props: { chat: Doc<'chats'>; user: Doc<'users'> }) {
  const me = useCurrentUser()
  const { data: last } = useQuery(api.chats.lastMessage, () => ({ chatId: props.chat._id }))
  const { data: isTyping } = useQuery(api.chats.isTyping, () => ({ chatId: props.chat._id, userId: props.user._id }))
  const isNew = () => seenMessages.isNew(props.chat._id, last(), me()?._id)

  return (
    <>
      <Show when={last()}>
        {(message) => <time datetime={new Date(message()._creationTime).toISOString()}>{when(message())}</time>}
      </Show>
      <span class="preview" data-new={isNew() ? '' : undefined}>
        <Show when={!isTyping()} fallback={<span class="typing">Typing</span>}>
          <Show when={last()} fallback={last() === null && 'No messages yet'}>
            {(message) => <MessagePreview message={message()} mine={message().userId === me()?._id} />}
          </Show>
        </Show>
      </span>
      <Show when={isNew()}>
        <span class="new">New</span>
      </Show>
    </>
  )
}

function when(message: Doc<'chat_messages'>) {
  const days = differenceInCalendarDays(new Date(), message._creationTime)
  return formatDate(message._creationTime, days === 0 ? 'HH:mm' : days < 7 ? 'EEE' : 'dd.MM.yyyy')
}
