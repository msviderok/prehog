import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { useStableQuery } from '@/lib/useStableQuery'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useQuery } from 'convex-solidjs'
import { createEffect, createMemo, mapArray, on, onCleanup, untrack } from 'solid-js'
import { openWindows } from '../openWindows'
import { seenMessages } from '../seenMessages'
import { news, type Talk } from './news'
import { phone } from './phone'
import { chatsTab } from './chatsTab'

const CARD_MS = 5000

/** Watches all chats. One of these at a time, and only for somebody with an account. */
export function useNews() {
  const me = useCurrentUser()
  const people = useStableQuery(api.users.usersWithChat, { reconcileKey: '_id' })
  let first = true

  const talks = mapArray(people.data, (user): Talk => {
    const started = !first
    const { data: chat } = useQuery(api.chats.findByUserId, { userId: user._id })
    const chatId = () => chat()?._id
    const args = () => ({ chatId: chatId()! })
    const enabled = () => ({ enabled: chatId() !== undefined })
    const { data: last } = useQuery(api.chats.lastMessage, args, enabled)
    createEffect(() => {
      const [id, message] = [chatId(), last()]
      if (id && message !== undefined) seenMessages.start(id, message, started)
    })

    const isNew = createMemo(() => {
      const id = chatId()
      return !!id && seenMessages.isNew(id, last(), me()?._id)
    })
    // Only for the number, so only while there is one to show.
    const { data: messages } = useQuery(api.chats.messages, args, () => ({ enabled: isNew() }))
    const fresh = createMemo(() => {
      const id = chatId()
      if (!id || !isNew()) return 0
      const all = messages()?.filter((message) => seenMessages.isNew(id, message, me()?._id)) ?? []
      return Math.max(1, all.length)
    })

    createEffect(
      on([last, isNew], ([message, unread]) => {
        const id = untrack(chatId)
        if (!id || !message || !unread) return
        // An open chat says so itself, a moment later.
        queueMicrotask(() => {
          if (isNew() && !isReading(id)) show(user, message)
        })
      }),
    )
    return { user, chatId, last, fresh }
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  function show(user: Doc<'users'>, message: Doc<'chat_messages'>) {
    if (untrack(news.card)?.message._id === message._id) return
    news.setCard({ user, chatId: message.chatId, message })
    clearTimeout(timer)
    timer = setTimeout(() => news.setCard(undefined), CARD_MS)
  }
  // Read somewhere else in the meantime.
  createEffect(() => {
    const card = news.card()
    if (card && !seenMessages.isNew(card.chatId, card.message, me()?._id)) news.setCard(undefined)
  })

  createEffect(() => {
    const now = people.data() ? talks() : undefined
    if (now) first = false
    news.setTalks(now)
  })
  onCleanup(() => {
    clearTimeout(timer)
    news.setTalks(undefined)
    news.setCard(undefined)
  })
}

/** It is on screen already, or the list that shows it is. */
function isReading(chatId: string) {
  if (openWindows.has(chatId)) return true
  if (!phone.isOpen()) return false
  const route = phone.route()
  return (route.app === 'chat' && route.chatId === chatId) || (route.app === 'chats' && chatsTab.on() === 'chats')
}
