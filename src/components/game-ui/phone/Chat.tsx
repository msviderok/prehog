import { api } from '@/convex/api'
import type { Doc, Id } from '@/convex/dataModel'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { useMutation, useQuery } from 'convex-solidjs'
import { PhoneIcon, PictureInPicture2Icon } from 'lucide-solid'
import { createMemo, Show } from 'solid-js'
import { ChatMessages } from '../ChatMessages'
import { Composer } from '../Composer'
import { newWindowSpot, openWindows } from '../openWindows'
import { CALL_FAILED, useCallWith } from '../useCallWith'
import { UserAvatar } from '../UserAvatar'
import { Note } from './parts'
import { phone } from './phone'

/** One chat, on the phone or, if it was moved there, in a window. */
export function Chat(props: { chatId: Id<'chats'> }) {
  const { data: user } = useQuery(api.users.byChatId, () => ({ chatId: props.chatId }))
  const { data: panel } = useQuery(api.floatingPanels.byType, () => ({
    params: { type: 'chat' as const, chatId: props.chatId },
  }))
  const removePanel = useMutation(api.floatingPanels.remove)
  // A tall screen has no windows, so a chat that was left in one is here.
  const window = createMemo(() => (framing.layout()?.frame === 'deck' ? undefined : panel()))

  return (
    <Show
      when={window()}
      fallback={
        <Show when={panel() !== undefined && user()}>{(them) => <Talking chatId={props.chatId} them={them()} />}</Show>
      }
    >
      {(open) => (
        <Note picture={<PictureInPicture2Icon aria-hidden="true" />} title="This chat is in a window">
          <button
            type="button"
            class="ink-button gold"
            data-key="bring-back"
            onClick={() => void removePanel.mutate({ floatingPanelId: open()._id })}
          >
            Bring it back
          </button>
        </Note>
      )}
    </Show>
  )
}

function Talking(props: { chatId: Id<'chats'>; them: Doc<'users'> }) {
  const { data: isOnline } = useQuery(api.users.isOnline, () => ({ userId: props.them._id }))
  const openChat = useMutation(api.chats.openChat)
  const call = useCallWith(() => props.them._id)

  async function toWindow() {
    const { chatId } = props
    const userId = props.them._id
    // The window comes to the middle of the street, not beside the phone.
    phone.back()
    phone.close()
    openWindows.focusNext(chatId)
    await openChat.mutate({ ...newWindowSpot('chat'), userId })
  }

  return (
    <>
      <div class="talk-bar">
        <UserAvatar user={props.them} showOnlineBadge={false} />
        <div class="who">
          <h2 title={props.them.fullname}>{props.them.fullname}</h2>
          <p class="presence" data-online={isOnline() ? '' : undefined}>
            {isOnline() ? 'Online' : 'Offline'}
          </p>
        </div>
        <div class="buttons">
          <Show when={framing.layout()?.frame !== 'deck'}>
            <button
              type="button"
              class="window-button"
              data-key="to-window"
              aria-label="Open in a classic window"
              title="Open in a classic window"
              onClick={() => void toWindow()}
            >
              <PictureInPicture2Icon aria-hidden="true" />
            </button>
          </Show>
          <button
            type="button"
            class="window-button call"
            data-key="call"
            aria-label={call.isOn() ? 'Show the call' : `Call ${props.them.fullname}`}
            title={call.isOn() ? 'Show the call' : 'Call'}
            disabled={call.busy()}
            onClick={() => void call.press()}
          >
            <PhoneIcon aria-hidden="true" />
          </button>
        </div>
      </div>
      <Show when={call.failed()}>
        <p class="blocked" role="alert">
          {CALL_FAILED}
        </p>
      </Show>
      <ChatMessages chatId={props.chatId} visible={phone.isOpen()} />
      <Composer chatId={props.chatId} />
    </>
  )
}
