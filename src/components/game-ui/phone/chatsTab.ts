import { createSignal } from 'solid-js'

const [on, set] = createSignal<'chats' | 'people'>('chats')

/** The Chats app opens on the tab it was left on. */
export const chatsTab = { on, set }
