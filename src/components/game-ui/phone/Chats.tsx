import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { guest } from '@/lib/guest'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useMutation, useQuery } from 'convex-solidjs'
import { differenceInCalendarDays, formatDate } from 'date-fns'
import { MessageSquarePlusIcon, UsersIcon } from 'lucide-solid'
import { createMemo, createSignal, For, Show, type ParentProps } from 'solid-js'
import { MessagePreview } from '../ChatMessages'
import { UserAvatar } from '../UserAvatar'
import { SignInNote } from './Account'
import { chatsTab } from './chatsTab'
import { news, type Talk } from './news'
import { Note } from './parts'
import { phone } from './phone'

export function Chats() {
  return (
    <Show when={!guest.playing()} fallback={<SignInNote reason="chat" />}>
      <div class="tabs" role="tablist" aria-label="Chats and people">
        <Tab id="chats">Chats</Tab>
        <Tab id="people">New people</Tab>
      </div>
      <Show when={chatsTab.on() === 'chats'} fallback={<People />}>
        <Talks />
      </Show>
    </Show>
  )
}

function Tab(props: ParentProps<{ id: 'chats' | 'people' }>) {
  return (
    <button
      type="button"
      role="tab"
      id={`hog-tab-${props.id}`}
      aria-controls="hog-tab-panel"
      aria-selected={chatsTab.on() === props.id}
      data-key={`tab-${props.id}`}
      onClick={() => chatsTab.set(props.id)}
    >
      {props.children}
    </button>
  )
}

const Panel = (props: ParentProps) => (
  <div class="list" data-scroller role="tabpanel" id="hog-tab-panel" aria-labelledby={`hog-tab-${chatsTab.on()}`}>
    {props.children}
  </div>
)

/** Who wrote last comes first. */
function Talks() {
  const sorted = createMemo(() =>
    [...(news.talks() ?? [])].sort((a, b) => (b.last()?._creationTime ?? 0) - (a.last()?._creationTime ?? 0)),
  )
  return (
    <Show
      when={!news.talks() || sorted().length}
      fallback={
        <Note picture={<MessageSquarePlusIcon aria-hidden="true" />} title="You don’t have any chats yet">
          <button
            type="button"
            class="ink-button gold"
            data-key="find"
            onClick={() => {
              chatsTab.set('people')
              // This button is gone now.
              queueMicrotask(() => document.getElementById('hog-tab-people')?.focus())
            }}
          >
            Message someone
          </button>
        </Note>
      }
    >
      <Panel>
        <For each={sorted()}>{(talk) => <TalkRow talk={talk} />}</For>
      </Panel>
    </Show>
  )
}

function TalkRow(props: { talk: Talk }) {
  const { user, chatId, last, fresh } = props.talk
  const me = useCurrentUser()
  const { data: isTyping } = useQuery(
    api.chats.isTyping,
    () => ({ chatId: chatId()!, userId: user._id }),
    () => ({ enabled: chatId() !== undefined }),
  )
  return (
    <button
      type="button"
      class="row"
      data-key={user._id}
      onClick={() => {
        const id = chatId()
        if (id) phone.go({ app: 'chat', chatId: id })
      }}
    >
      <UserAvatar user={user} />
      <span class="name">{user.fullname}</span>
      <span class="time">
        <Show when={last()}>
          {(message) => <time datetime={new Date(message()._creationTime).toISOString()}>{when(message())}</time>}
        </Show>
      </span>
      <span class="preview" data-new={fresh() ? '' : undefined}>
        <Show when={!isTyping()} fallback={<span class="typing">Typing</span>}>
          <Show when={last()} fallback={last() === null && 'No messages yet'}>
            {(message) => <MessagePreview message={message()} mine={message().userId === me()?._id} />}
          </Show>
        </Show>
      </span>
      <Show when={fresh()}>
        <span class="new">{fresh()} new</span>
      </Show>
    </button>
  )
}

function when(message: Doc<'chat_messages'>) {
  const days = differenceInCalendarDays(new Date(), message._creationTime)
  return formatDate(message._creationTime, days === 0 ? 'HH:mm' : days < 7 ? 'EEE' : 'dd.MM.yyyy')
}

function People() {
  const strangers = useQuery(api.users.unconnectedUsers, {}, { keepPreviousData: true })
  const initChat = useMutation(api.chats.initChat)
  const [failed, setFailed] = createSignal(false)
  let starting = false

  async function start(user: Doc<'users'>) {
    if (starting) return
    starting = true
    setFailed(false)
    try {
      const chatId = await initChat.mutateAsync({ userId: user._id })
      // Unless they went somewhere else in the meantime.
      if (phone.route().app === 'chats') phone.go({ app: 'chat', chatId })
    } catch (error) {
      console.warn('Could not start the chat', error)
      setFailed(true)
    } finally {
      starting = false
    }
  }

  return (
    <Show
      when={!strangers.data() || strangers.data()!.length}
      fallback={<Note picture={<UsersIcon aria-hidden="true" />} title="You already know everyone here. Impressive!" />}
    >
      <Panel>
        <Show when={failed()}>
          <p class="blocked" role="alert">
            That didn’t work. Try it again.
          </p>
        </Show>
        <For each={strangers.data()}>
          {(user) => (
            <button type="button" class="row" data-key={user._id} onClick={() => void start(user)}>
              <UserAvatar user={user} />
              <span class="name">{user.fullname}</span>
            </button>
          )}
        </For>
      </Panel>
    </Show>
  )
}
