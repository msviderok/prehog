import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { useMutation, useQuery } from 'convex-solidjs'
import { MessageSquareIcon, MessageSquarePlusIcon, XIcon } from 'lucide-solid'
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  mapArray,
  on,
  onCleanup,
  Show,
  type Accessor,
} from 'solid-js'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { CHATS_LIST, chatsListAnchor } from './chatsList'
import './chrome.css'
import { newWindowSpot, openWindows } from './openWindows'
import { placePopover } from './placePopover'
import { seenMessages } from './seenMessages'
import { UserCard } from './UserCard'

const NEWS = { message: 'New message', online: 'Someone you know is online' }

/**
 * The "Chats" button and the paper panel it opens. The panel is a native popover, so no scene can cut it off. There is
 * one of these at a time: on the street, or below it on a screen that is taller than wide.
 */
export function ChatsButton(props: { class?: string }) {
  const [open, setOpen] = createSignal(false)
  const [activeTab, setActiveTab] = createSignal<'chats' | 'users'>('chats')
  const usersWithChat = useQuery(api.users.usersWithChat, {}, { keepPreviousData: true })
  const unconnectedUsers = useQuery(api.users.unconnectedUsers, {}, { keepPreviousData: true })

  const news = useChatNews(usersWithChat.data)

  let button!: HTMLButtonElement
  let panel!: HTMLElement
  function place() {
    // On the console it is a sheet with a place of its own, see `windows.css`.
    if (framing.layout()?.frame === 'deck') {
      panel.removeAttribute('style')
      delete panel.dataset.side
    } else placePopover(chatsListAnchor.get() ?? button, panel, 'below')
  }
  function close() {
    panel.hidePopover()
    // Otherwise Space would press the sign again instead of jumping.
    button.blur()
  }

  createEffect(() => {
    if (!open()) return
    // Escape closes the panel and nothing else, not the tip of the encounter behind it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      event.preventDefault()
      panel.hidePopover()
      ;(chatsListAnchor.get() ?? button).focus()
    }
    // The lists arrive later and change its height.
    const observer = new ResizeObserver(place)
    observer.observe(panel)
    createEffect(on(framing.layout, () => requestAnimationFrame(place)))
    window.addEventListener('keydown', onKeyDown, true)
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener('keydown', onKeyDown, true)
    })
  })

  return (
    <>
      <button
        ref={button}
        type="button"
        class={props.class}
        aria-haspopup="dialog"
        aria-expanded={open()}
        popovertarget={CHATS_LIST}
        onClick={(event) => chatsListAnchor.set(event.currentTarget)}
      >
        <MessageSquareIcon aria-hidden="true" />
        Chats
        <Show when={news()}>
          {(kind) => (
            <span class="news" data-kind={kind()} title={NEWS[kind()]}>
              <span class="sr-only">. {NEWS[kind()]}</span>
            </span>
          )}
        </Show>
      </button>
      <section
        ref={panel}
        id={CHATS_LIST}
        popover="auto"
        role="dialog"
        aria-label="Chats and people"
        data-surface="scenery"
        data-interactive="true"
        class="chrome-panel on-paper"
        onToggle={(event) => {
          const opened = event.newState === 'open'
          if (opened) place()
          setOpen(opened)
        }}
      >
        <Tabs variant="line" value={activeTab()} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="chats">Chats</TabsTrigger>
            <TabsTrigger value="users">New people</TabsTrigger>
            {/* Only where the panel is a sheet: there is little left to tap next to it. */}
            <button type="button" class="window-button close" aria-label="Close" onClick={close}>
              <XIcon aria-hidden="true" />
            </button>
          </TabsList>

          <TabsContent value="chats">
            <Show
              when={usersWithChat.data()?.length}
              fallback={
                <div class="empty">
                  You don’t have any chats yet
                  <button type="button" class="ink-button gold" onClick={() => setActiveTab('users')}>
                    <MessageSquarePlusIcon aria-hidden="true" />
                    Message someone
                  </button>
                </div>
              }
            >
              <For each={usersWithChat.data()}>{(user) => <UserListItem user={user} onPick={close} />}</For>
            </Show>
          </TabsContent>
          <TabsContent value="users">
            <Show
              when={unconnectedUsers.data()?.length}
              fallback={<div class="empty">You already know everyone here. Impressive!</div>}
            >
              <For each={unconnectedUsers.data()}>
                {(user) => <UnconnectedUserListItem user={user} onPick={close} />}
              </For>
            </Show>
          </TabsContent>
        </Tabs>
      </section>
    </>
  )
}

function UserListItem(props: { user: Doc<'users'>; onPick: () => void }) {
  const openChat = useMutation(api.chats.openChat)
  const { data: chat } = useQuery(api.chats.findByUserId, () => ({ userId: props.user._id }))
  const { data: floatingPanel } = useQuery(
    api.floatingPanels.byType,
    () => ({ params: { type: 'chat' as const, chatId: chat()?._id as any } }),
    () => ({ enabled: chat()?._id != null }),
  )

  return (
    <UserCard
      user={props.user}
      chat={chat()}
      onClick={() => {
        const id = chat()?._id
        if (!id) return
        // Measured before the panel closes, so the window opens next to it and not where it is.
        const spot = newWindowSpot('chat')
        props.onPick()
        if (floatingPanel()) openWindows.show(id)
        else void openChat.mutate({ ...spot, userId: props.user._id })
      }}
    />
  )
}

function UnconnectedUserListItem(props: { user: Doc<'users'>; onPick: () => void }) {
  const initChat = useMutation(api.chats.initChat)
  return (
    <UserCard
      user={props.user}
      onClick={() => {
        const spot = newWindowSpot('chat')
        props.onPick()
        void initChat.mutate({ ...spot, userId: props.user._id })
      }}
    />
  )
}

/** What the dot on the sign means: a message that came in since the page opened, or somebody to talk to. */
function useChatNews(people: Accessor<Doc<'users'>[] | undefined>) {
  const me = useCurrentUser()
  const { otherPlayersIds } = useGlobalState()
  const isOnline = createMemo(() => people()?.some((user) => otherPlayersIds().includes(user._id)) ?? false)
  // The list below asks for the same things, so none of this is fetched twice.
  const news = mapArray(people, (user) => {
    const { data: chat } = useQuery(api.chats.findByUserId, { userId: user._id })
    const { data: last } = useQuery(
      api.chats.lastMessage,
      () => ({ chatId: chat()?._id as any }),
      () => ({ enabled: chat()?._id != null }),
    )
    createEffect(() => {
      const [id, message] = [chat()?._id, last()]
      if (id && message !== undefined) seenMessages.start(id, message)
    })
    return () => {
      const id = chat()?._id
      return !!id && seenMessages.isNew(id, last(), me()?._id)
    }
  })
  return createMemo(() => {
    if (news().some((isNew) => isNew())) return 'message' as const
    return isOnline() ? ('online' as const) : undefined
  })
}
