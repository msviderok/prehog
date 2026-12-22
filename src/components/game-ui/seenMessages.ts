import type { Doc } from '@/convex/dataModel'
import { createStore } from 'solid-js/store'

/** The newest message of each chat that was on screen. Nothing is saved, so "new" means new since this page opened. */
const [seen, setSeen] = createStore<Record<string, number | undefined>>({})

type Message = Doc<'chat_messages'> | null

export const seenMessages = {
  /** What was already there when the page opened is not news. */
  start(chatId: string, last: Message) {
    if (seen[chatId] === undefined) setSeen(chatId, last?._creationTime ?? 0)
  },
  mark(chatId: string, last: Message) {
    if (last && last._creationTime > (seen[chatId] ?? -1)) setSeen(chatId, last._creationTime)
  },
  isNew(chatId: string, last: Message | undefined, me: string | undefined) {
    const time = seen[chatId]
    return !!last && time !== undefined && last.userId !== me && last._creationTime > time
  },
}
