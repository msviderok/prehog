import { api } from '@/convex/api'
import type { Doc, Id } from '@/convex/dataModel'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { debounce, throttle } from '@solid-primitives/scheduled'
import { useMutation, useQuery } from 'convex-solidjs'
import { ChevronLeftIcon, PhoneIcon, SendIcon } from 'lucide-solid'
import { createMemo, createSignal, Show } from 'solid-js'
import { ChatMessages } from './ChatMessages'
import './chrome.css'
import { useFloatingContext } from './FloatingContext'
import { CALL, newWindowSpot, openWindows } from './openWindows'
import { UserAvatar } from './UserAvatar'
import { CHATS_LIST, chatsListAnchor } from './chatsList'
import { FullScreenButton, WindowBar } from './WindowBar'
import './windows.css'

export function ChatPanel(props: { chatId: Id<'chats'> }) {
  const { data: chat } = useQuery(api.chats.byId, () => ({ chatId: props.chatId }))
  const { data: user } = useQuery(
    api.users.byChatId,
    () => ({ chatId: chat()?._id as any }),
    () => ({ enabled: chat()?._id != null }),
  )
  const isLoaded = createMemo(() => !!(chat() && user()))
  return (
    <Show when={isLoaded()}>
      <ChatPanelContent chat={chat()!} user={user()!} />
    </Show>
  )
}

function ChatPanelContent(props: { chat: Doc<'chats'>; user: Doc<'users'> }) {
  const { closePanel, docked } = useFloatingContext()
  const currentUser = useCurrentUser()
  const currentCall = useQuery(api.activeCall.get, {})
  const initCall = useMutation(api.calls.initCall)
  const { data: isOnline } = useQuery(api.users.isOnline, () => ({ userId: props.user._id }))

  const isOnCallWithUser = createMemo(() => {
    const call = currentCall.data()
    const me = currentUser()
    if (!call || !me) return false

    const meCallingUser = call.fromUserId === me._id && call.toUserId === props.user._id
    const userCallingMe = call.fromUserId === props.user._id && call.toUserId === me._id
    return meCallingUser || userCallingMe
  })

  return (
    <section
      class="ink-window chat-window on-paper"
      data-surface="paper"
      aria-label={`Chat with ${props.user.fullname}`}
    >
      <WindowBar
        onClose={closePanel}
        buttons={
          <>
            <button
              type="button"
              class="window-button call"
              aria-label={isOnCallWithUser() ? 'Show the call' : `Call ${props.user.fullname}`}
              aria-pressed={isOnCallWithUser()}
              disabled={initCall.isLoading()}
              onClick={() => {
                if (isOnCallWithUser()) openWindows.show(CALL)
                else void initCall.mutate({ ...newWindowSpot('call'), userId: props.user._id })
              }}
            >
              <PhoneIcon aria-hidden="true" />
            </button>
            <Show when={docked()}>
              <FullScreenButton class="window-button" shrinkLabel="Back to split screen" />
            </Show>
          </>
        }
      >
        {/* The sheet lies on the "Chats" button, so the way to the other chats is in here. */}
        <Show when={docked()} fallback={<UserAvatar user={props.user} showOnlineBadge={false} />}>
          <button
            type="button"
            class="back"
            aria-label="All chats"
            title="All chats"
            aria-haspopup="dialog"
            popovertarget={CHATS_LIST}
            onClick={(event) => chatsListAnchor.set(event.currentTarget)}
          >
            <ChevronLeftIcon aria-hidden="true" />
            <UserAvatar user={props.user} showOnlineBadge={false} />
          </button>
        </Show>
        <div class="who">
          <h2 title={props.user.fullname}>{props.user.fullname}</h2>
          <p class="presence" data-online={isOnline() ? '' : undefined}>
            {isOnline() ? 'Online' : 'Offline'}
          </p>
        </div>
      </WindowBar>

      <ChatMessages chatId={props.chat._id} />
      <Composer chatId={props.chat._id} />
    </section>
  )
}

function Composer(props: { chatId: Id<'chats'> }) {
  const [text, setText] = createSignal('')
  const [failed, setFailed] = createSignal(false)
  const sendMessage = useMutation(api.chats.sendMessage)
  const setIsTyping = useMutation(api.chats.setIsTyping)
  const signalTypingStart = throttle(() => setIsTyping.mutate({ isTyping: true, chatId: props.chatId }), 500)
  const signalTypingEnd = debounce(() => setIsTyping.mutate({ isTyping: false, chatId: props.chatId }), 1000)

  /** The field stays enabled and focused while this runs, or the next keys would move the hedgehog. */
  async function send() {
    const body = text().trim()
    if (!body) return
    setText('')
    setFailed(false)
    signalTypingStart.clear()
    signalTypingEnd.clear()
    void setIsTyping.mutate({ isTyping: false, chatId: props.chatId })
    try {
      await sendMessage.mutateAsync({ chatId: props.chatId, body })
    } catch (error) {
      console.warn('Could not send the message', error)
      setText((written) => (written ? `${body}\n${written}` : body))
      setFailed(true)
    }
  }

  return (
    <form
      class="composer"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      <Show when={failed()}>
        <p role="alert">That didn’t go through. Try sending it again.</p>
      </Show>
      <textarea
        name="message"
        rows="1"
        aria-label="Message"
        placeholder="Write a message"
        enterkeyhint="send"
        autocomplete="off"
        value={text()}
        onInput={(event) => {
          setText(event.currentTarget.value)
          signalTypingStart()
          signalTypingEnd()
        }}
        onKeyDown={(event) => {
          // Back to the street.
          if (event.key === 'Escape') event.currentTarget.blur()
          if (event.key !== 'Enter' || event.isComposing) return
          if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
          event.preventDefault()
          void send()
        }}
      />
      <button
        type="submit"
        class="ink-button gold"
        aria-disabled={!text().trim()}
        // Keeps the focus in the field, and the keyboard of a phone open.
        onMouseDown={(event) => event.preventDefault()}
      >
        <SendIcon aria-hidden="true" />
        <span class="label">Send</span>
      </button>
    </form>
  )
}
