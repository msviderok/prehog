import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { getNewPanelPosition } from '@/lib/utils'
import { useUser } from 'clerk-solidjs-tanstack-start'
import { useMutation, useQuery } from 'convex-solidjs'
import { ChevronsLeftIcon, MessageSquarePlusIcon } from 'lucide-solid'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { Button } from '../ui/button'
import { Card, CardCloseAction, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Toggle } from '../ui/toggle'
import { UserCard } from './UserCard'

export function ActionBar() {
  const user = useUser()
  const [open, setOpen] = createSignal(false)
  const [activeTab, setActiveTab] = createSignal<'chats' | 'users'>('chats')
  const usersWithChat = useQuery(api.users.usersWithChat, {}, { keepPreviousData: true })
  const unconnectedUsers = useQuery(api.users.unconnectedUsers, {}, { keepPreviousData: true })

  return (
    <div data-interactive="true" class="fixed top-0 left-0 z-1 flex w-full items-start gap-4 p-4">
      <div class="&:border-red-500 flex flex-col gap-1 whitespace-break-spaces *:border" />
      <Card
        data-open={open()}
        class="h-14 w-14 overflow-hidden border-none bg-transparent whitespace-nowrap ring-0! transition-all ease-out data-open:size-90 data-open:bg-card data-open:ring-1!"
      >
        <CardHeader class="flex items-center justify-between gap-2">
          <div class="group grid cursor-pointer grid-cols-[auto_1fr] grid-rows-2 gap-x-3">
            <button
              type="button"
              aria-label="Toggle action bar"
              aria-expanded={open()}
              class="row-span-full self-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
              onClick={() => setOpen((v) => !v)}
            >
              <Avatar class="outline-2 outline-accent md:size-7">
                <AvatarImage src={user.user()?.imageUrl} />
                <AvatarFallback fullName={user.user()?.fullName} />
              </Avatar>
            </button>
            <CardTitle
              // @ts-expect-error content is a valid attribute
              content={user.user()?.fullName ?? ''}
              class="linear relative opacity-0 transition-colors duration-300 group-hover:text-foreground/50 group-data-open/card:opacity-100 after:absolute after:top-0 after:left-0 after:size-full after:w-0 after:overflow-hidden after:whitespace-nowrap after:text-accent after:transition-all after:duration-300 after:ease-out after:content-[attr(content)] group-hover:after:w-full"
            >
              {user.user()?.fullName}
            </CardTitle>

            <div class="col-2 flex items-center gap-1 text-xs text-muted-foreground opacity-0 group-data-open/card:opacity-100">
              <ChevronsLeftIcon class="relative -top-px h-3.5 w-0 opacity-0 transition-all group-hover:w-3.5 group-hover:animate-shakeX group-hover:opacity-100" />
              <span class="-translate-x-1 group-hover:translate-x-0">Click to open Clerk settings</span>
            </div>
          </div>
          <CardCloseAction onClick={() => setOpen(false)} />
        </CardHeader>
        <CardContent class="p-0 opacity-0 transition-opacity delay-50 duration-300 group-data-open/card:opacity-100">
          <Tabs variant="line" value={activeTab()} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="chats">Chats</TabsTrigger>
              <TabsTrigger value="users">Unconnected users</TabsTrigger>
            </TabsList>

            <TabsContent value="chats">
              <Show
                when={usersWithChat.data()?.length}
                fallback={
                  <div class="flex min-h-40 flex-col items-center justify-center gap-2 text-sm font-extralight tracking-wide text-muted-foreground">
                    <span>You don't have any chats yet</span>
                    <Button size="md" variant="plain" onClick={() => setActiveTab('users')}>
                      <MessageSquarePlusIcon />
                      Message user
                    </Button>
                  </div>
                }
              >
                <For each={usersWithChat.data()}>{(user) => <UserListItem {...user} />}</For>
              </Show>
            </TabsContent>
            <TabsContent value="users">
              <Show
                when={unconnectedUsers.data()?.length}
                fallback={
                  <div class="flex min-h-40 flex-col items-center justify-center gap-1 text-sm font-extralight tracking-wide text-muted-foreground">
                    <span>You already connected with them all.</span>
                    <span class="text-sm font-bold">Impressive!</span>
                  </div>
                }
              >
                <div class="flex w-full flex-col gap-1">
                  <For each={unconnectedUsers.data()}>{(user) => <UnconnectedUserListItem {...user} />}</For>
                </div>
              </Show>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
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
