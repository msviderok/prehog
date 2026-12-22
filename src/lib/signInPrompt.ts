import { createSignal } from 'solid-js'

/** What the guest was after when we asked them to sign in. */
export type SignInReason = Exclude<CurrentScene, 'main'> | 'wardrobe' | 'chat' | 'account'

const [reason, setReason] = createSignal<SignInReason>()

/** The sign-in window over the running game, see `SignInModal`. */
export const signInPrompt = {
  reason,
  open: (next: SignInReason) => void setReason(next),
  close: () => void setReason(undefined),
}
