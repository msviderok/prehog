import type { Doc, Id } from '@/convex/dataModel'
import { createMemo, createRoot, createSignal, type Accessor } from 'solid-js'

/** Somebody you have a chat with. */
export type Talk = {
  user: Doc<'users'>
  chatId: Accessor<Id<'chats'> | undefined>
  /** `null` when nobody has written yet. */
  last: Accessor<Doc<'chat_messages'> | null | undefined>
  /** Messages from them that nobody has looked at. */
  fresh: Accessor<number>
}
export type Card = { user: Doc<'users'>; chatId: Id<'chats'>; message: Doc<'chat_messages'> }

/** `undefined` until the server has answered, and for guests. */
const [talks, setTalks] = createSignal<readonly Talk[]>()
const [card, setCard] = createSignal<Card>()
const count = createRoot(() => createMemo(() => (talks() ?? []).reduce((sum, talk) => sum + talk.fresh(), 0)))

/** The chats, and what is new in them. `News.tsx` keeps this up to date, whether the phone is out or not. */
export const news = {
  talks,
  setTalks,
  count,
  /** What just came in, for a few seconds. */
  card,
  setCard,
}
