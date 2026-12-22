import { guest } from '@/lib/guest'
import { signInPrompt } from '@/lib/signInPrompt'
import { useClerk, useUser } from 'clerk-solidjs-tanstack-start'
import { MessageSquareIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { ChatsButton } from './ChatsButton'
import './chrome.css'
import { PingButton } from './PingButton'
import './shop-window.css'

/**
 * The empty window of the brown building at the start of `main`: the signs behind the glass are the game's own
 * controls. They are part of the street, so they come and go with it.
 */
export function ShopWindow() {
  return (
    <div class="shop-window" data-surface="scenery" data-interactive="true" role="group" aria-label="Chats and account">
      <Show when={!guest.playing()} fallback={<GuestSigns />}>
        <ChatsButton class="window-sign" />
        <AccountSign />
      </Show>
      <PingButton scene="main" note="above" class="window-sign" />
    </div>
  )
}

function AccountSign() {
  const user = useUser()
  const clerk = useClerk()
  return (
    <button
      type="button"
      aria-label="Your account"
      title="Your account"
      class="window-sign portrait"
      onClick={() => clerk()?.openUserProfile()}
    >
      <Avatar>
        <AvatarImage src={user.user()?.imageUrl} alt="" />
        <AvatarFallback fullName={user.user()?.fullName} />
      </Avatar>
    </button>
  )
}

/** Chats are there for guests too, but locked. */
function GuestSigns() {
  return (
    <>
      <button
        type="button"
        aria-label="Chats and calls. Sign in to unlock."
        class="window-sign"
        onClick={() => signInPrompt.open('chat')}
      >
        <MessageSquareIcon aria-hidden="true" />
        Chats
        <svg
          class="lock"
          viewBox="0 0 72 84"
          aria-hidden="true"
          stroke="var(--ph-pure-black)"
          stroke-width="8"
          stroke-linejoin="round"
        >
          <path d="M20 40V25Q20 6 36 6T52 25V40" fill="none" stroke-width="22" />
          <path d="M20 40V25Q20 6 36 6T52 25V40" fill="none" stroke="var(--notebook-bg)" />
          <path d="M8 40h56v36H8Z" fill="var(--ph-mustard-yellow)" />
          <path d="M36 54v9" stroke-width="10" stroke-linecap="round" />
        </svg>
      </button>
      <button type="button" class="window-sign gold" onClick={() => signInPrompt.open('account')}>
        Sign in
      </button>
    </>
  )
}
