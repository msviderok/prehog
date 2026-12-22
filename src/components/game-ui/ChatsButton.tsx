import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { getNewPanelPosition } from '@/lib/utils'
import { useMutation, useQuery } from 'convex-solidjs'
import { MessageSquareIcon, MessageSquarePlusIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, createUniqueId, For, onCleanup, Show } from 'solid-js'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Toggle } from '../ui/toggle'
import './chrome.css'
import { placePopover } from './placePopover'
import { UserCard } from './UserCard'

/** The "Chats" button and the paper panel it opens. The panel is a native popover, so no scene can cut it off. */
export function ChatsButton(props: { class?: string }) {
  const id = createUniqueId()
  const [open, setOpen] = createSignal(false)
  const [activeTab, setActiveTab] = createSignal<'chats' | 'users'>('chats')
  const usersWithChat = useQuery(api.users.usersWithChat, {}, { keepPreviousData: true })
  const unconnectedUsers = useQuery(api.users.unconnectedUsers, {}, { keepPreviousData: true })

  let button!: HTMLButtonElement
  let panel!: HTMLElement
  const place = () => placePopover(button, panel, 'below')

  createEffect(() => {
    if (!open()) return
    // Escape closes the panel and nothing else, not the tip of the encounter behind it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      event.preventDefault()
      panel.hidePopover()
      button.focus()
    }
    // The lists arrive later and change its height.
    const observer = new ResizeObserver(place)
    observer.observe(panel)
    window.addEventListener('resize', place)
    window.addEventListener('keydown', onKeyDown, true)
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener('resize', place)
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
        popovertarget={id}
      >
        <MessageSquareIcon aria-hidden="true" />
        Chats
      </button>
      <section
        ref={panel}
        id={id}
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
              <For each={usersWithChat.data()}>{(user) => <UserListItem {...user} />}</For>
            </Show>
          </TabsContent>
          <TabsContent value="users">
            <Show
              when={unconnectedUsers.data()?.length}
              fallback={<div class="empty">You already know everyone here. Impressive!</div>}
            >
              <For each={unconnectedUsers.data()}>{(user) => <UnconnectedUserListItem {...user} />}</For>
            </Show>
          </TabsContent>
        </Tabs>
      </section>
    </>
  )
}

function UserListItem(props: Doc<'users'>) {
  let ref!: HTMLButtonElement
  const openChat = useMutation(api.chats.openChat)
  const { data: chat } = useQuery(api.chats.findByUserId, { userId: props._id })
  const { data: floatingPanel } = useQuery(
    api.floatingPanels.byType,
    () => ({ params: { type: 'chat' as const, chatId: chat()?._id as any } }),
    () => ({ enabled: chat()?._id != null }),
  )

  const isChatOpen = createMemo(() => !!floatingPanel())

  return (
    <Toggle
      ref={ref}
      pressed={isChatOpen()}
      onPressedChange={(pressed) => {
        if (!pressed) return
        if (!chat()?._id) throw new Error('Chat not found')
        openChat.mutate({ ...getNewPanelPosition(ref), userId: props._id })
      }}
      render={(p) => <UserCard {...p} user={props} isLoading={openChat.isLoading()} />}
    />
  )
}

function UnconnectedUserListItem(props: Doc<'users'>) {
  let ref!: HTMLDivElement
  const initChat = useMutation(api.chats.initChat)
  return (
    <UserCard
      ref={ref}
      user={props}
      isLoading={initChat.isLoading()}
      onClick={async () => {
        initChat.mutate({ ...getNewPanelPosition(ref), userId: props._id })
      }}
    />
  )
}
