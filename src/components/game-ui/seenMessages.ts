import type { Doc } from '@/convex/dataModel'
import { createStore } from 'solid-js/store'

/** The newest message of each chat that was on screen. Nothing is saved, so "new" means new since this page opened. */
const [seen, setSeen] = createStore<Record<string, number | undefined>>({})

type Message = Doc<'chat_messages'>

export const seenMessages = {
  /** What was already there when the page opened is not news. In a chat that started after that, everything is. */
  start(chatId: string, last: Message | null, fresh = false) {
    if (seen[chatId] === undefined) setSeen(chatId, fresh ? 0 : (last?._creationTime ?? 0))
  },
  mark(chatId: string, last: Message | null) {
    if (last && last._creationTime > (seen[chatId] ?? -1)) setSeen(chatId, last._creationTime)
  },
  isNew(chatId: string, message: Message | null | undefined, me: string | undefined) {
    const time = seen[chatId]
    return !!message && time !== undefined && message.userId !== me && message._creationTime > time
  },
}
