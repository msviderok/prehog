import { guest } from '@/lib/guest'
import { signInPrompt, type SignInReason } from '@/lib/signInPrompt'
import { useClerk, useUser } from 'clerk-solidjs-tanstack-start'
import { LockIcon, UserIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import { Avatar, AvatarFallback, AvatarImage } from '../../ui/avatar'
import { Note } from './parts'
import { phone } from './phone'

export function Account() {
  const { user } = useUser()
  const clerk = useClerk()
  return (
    <Show when={!guest.playing()} fallback={<SignInNote reason="account" />}>
      <div class="empty-note">
        <Avatar>
          <AvatarImage src={user()?.imageUrl} alt="" />
          <AvatarFallback fullName={user()?.fullName}>
            {user()?.fullName ? undefined : <UserIcon aria-hidden="true" />}
          </AvatarFallback>
        </Avatar>
        <h2>{user()?.fullName ?? user()?.primaryEmailAddress?.emailAddress}</h2>
        <div class="answers">
          <button
            type="button"
            class="ink-button"
            data-key="manage"
            onClick={() => {
              // It opens over the street, and the phone keeps the keyboard while it is out.
              phone.close()
              clerk()?.openUserProfile()
            }}
          >
            Manage account
          </button>
          <button
            type="button"
            class="ink-button"
            data-key="sign-out"
            onClick={() => void clerk()?.signOut({ redirectUrl: '/login' })}
          >
            Sign out
          </button>
        </div>
      </div>
    </Show>
  )
}

/** Guests see what an account is good for. */
export function SignInNote(props: { reason: Extract<SignInReason, 'chat' | 'account'> }) {
  const chat = props.reason === 'chat'
  return (
    <Note
      picture={chat ? <LockIcon aria-hidden="true" /> : <UserIcon aria-hidden="true" />}
      title={chat ? 'Chats and calls need an account' : 'You’re playing as a guest'}
      text={chat ? 'Sign in to talk to the other hogs.' : 'Sign in to chat, call and visit the other scenes.'}
    >
      <button
        type="button"
        class="ink-button gold"
        data-key="sign-in"
        onClick={() => {
          phone.close()
          signInPrompt.open(props.reason)
        }}
      >
        Sign in
      </button>
    </Note>
  )
}
