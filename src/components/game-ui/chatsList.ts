/** The list of chats is one native popover with several buttons that open it. */
export const CHATS_LIST = 'chats-list'

let anchor: HTMLElement | undefined

/** The button that opened it last. The list hangs on it, and gives the focus back to it. */
export const chatsListAnchor = {
  get: () => (anchor?.isConnected ? anchor : undefined),
  set: (button: HTMLElement) => (anchor = button),
}
