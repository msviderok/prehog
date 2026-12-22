import { guest } from '@/lib/guest'
import { signInPrompt } from '@/lib/signInPrompt'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { useClerk, useUser } from 'clerk-solidjs-tanstack-start'
import { MessageSquareIcon, UserIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { ChatsButton } from './ChatsButton'
import './chrome.css'
import { PingButton } from './PingButton'
import './shop-window.css'

/**
 * The empty window of the brown building at the start of `main`: the signs behind the glass are the game's own
 * controls. They are part of the street, so they come and go with it. On a screen that is taller than wide they are
 * below the street instead, see `DeckControls`.
 */
export function ShopWindow() {
  return (
    <Show when={framing.layout()?.frame !== 'deck'}>
      <div
        class="shop-window"
        data-surface="scenery"
        data-interactive="true"
        role="group"
        aria-label="Chats and account"
      >
        <GameControls scene="main" class="window-sign" />
      </div>
    </Show>
  )
}

/** Chats, account and "Ping me", for whoever is playing. `class` says what they are made of. */
export function GameControls(props: { scene: CurrentScene; class: string }) {
  return (
    <>
      <Show when={!guest.playing()} fallback={<GuestControls class={props.class} />}>
        <ChatsButton class={props.class} />
        <AccountButton class={props.class} />
      </Show>
      <PingButton scene={props.scene} note="above" class={props.class} />
    </>
  )
}

function AccountButton(props: { class: string }) {
  const user = useUser()
  const clerk = useClerk()
  return (
    <button
      type="button"
      aria-label="Your account"
      title="Your account"
      class={`${props.class} portrait`}
      onClick={() => clerk()?.openUserProfile()}
    >
      <Avatar>
        <AvatarImage src={user.user()?.imageUrl} alt="" />
        <AvatarFallback fullName={user.user()?.fullName}>
          {user.user()?.fullName ? undefined : <UserIcon aria-hidden="true" />}
        </AvatarFallback>
      </Avatar>
    </button>
  )
}

/** Chats are there for guests too, but locked. */
function GuestControls(props: { class: string }) {
  return (
    <>
      <button
        type="button"
        aria-label="Chats and calls. Sign in to unlock."
        class={props.class}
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
      <button type="button" class={`${props.class} gold`} onClick={() => signInPrompt.open('account')}>
        Sign in
      </button>
    </>
  )
}
