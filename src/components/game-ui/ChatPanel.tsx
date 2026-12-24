import { api } from '@/convex/api'
import type { Doc, Id } from '@/convex/dataModel'
import { useQuery } from 'convex-solidjs'
import { PhoneIcon, SmartphoneIcon } from 'lucide-solid'
import { createMemo, Show } from 'solid-js'
import { ChatMessages } from './ChatMessages'
import './chrome.css'
import { Composer } from './Composer'
import { useFloatingContext } from './FloatingContext'
import { phone } from './phone/phone'
import { CALL_FAILED, useCallWith } from './useCallWith'
import { UserAvatar } from './UserAvatar'
import { WindowBar } from './WindowBar'
import './windows.css'

/** A chat in a window of its own. The one on the phone is `phone/Chat.tsx`. */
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
  const { closePanel } = useFloatingContext()
  const { data: isOnline } = useQuery(api.users.isOnline, () => ({ userId: props.user._id }))
  const call = useCallWith(() => props.user._id)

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
              aria-label={call.isOn() ? 'Show the call' : `Call ${props.user.fullname}`}
              aria-pressed={call.isOn()}
              disabled={call.busy()}
              onClick={() => void call.press()}
            >
              <PhoneIcon aria-hidden="true" />
            </button>
            <button
              type="button"
              class="window-button"
              aria-label="Back to the phone"
              title="Back to the phone"
              onClick={() => {
                if (phone.open({ app: 'chat', chatId: props.chat._id })) closePanel()
              }}
            >
              <SmartphoneIcon aria-hidden="true" />
            </button>
          </>
        }
      >
        <UserAvatar user={props.user} showOnlineBadge={false} />
        <div class="who">
          <h2 title={props.user.fullname}>{props.user.fullname}</h2>
          <p class="presence" data-online={isOnline() ? '' : undefined}>
            {isOnline() ? 'Online' : 'Offline'}
          </p>
        </div>
      </WindowBar>

      <Show when={call.failed()}>
        <p class="blocked" role="alert">
          {CALL_FAILED}
        </p>
      </Show>
      <ChatMessages chatId={props.chat._id} visible />
      <Composer chatId={props.chat._id} />
    </section>
  )
}
