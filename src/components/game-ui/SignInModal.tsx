import { guest } from '@/lib/guest'
import { signInPrompt, type SignInReason } from '@/lib/signInPrompt'
import '@/loading/signin.css'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { getHotkeyManager } from '@tanstack/solid-hotkeys'
import { SignIn, useAuth } from 'clerk-solidjs-tanstack-start'
import { XIcon } from 'lucide-solid'
import { createEffect, onCleanup, Show, untrack } from 'solid-js'

const TITLE: Record<SignInReason, string> = {
  experience: 'Sign in with @posthog.com to step inside',
  application: 'Sign in with @posthog.com to read my application',
  personal: 'Sign in with @posthog.com to grab a seat',
  pet: 'Sign in with @posthog.com to see my projects',
  wardrobe: 'Sign in with @posthog.com to pick your exact outfit',
  chat: 'Sign in with @posthog.com to chat and call',
  account: 'Sign in with @posthog.com',
}

/** Sign in right over the street. The guest game keeps running underneath and carries on afterwards. */
export function SignInModal() {
  return (
    <Show when={guest.playing() && signInPrompt.reason()} keyed>
      {(reason) => <Modal reason={reason} />}
    </Show>
  )
}

function Modal(props: { reason: SignInReason }) {
  const auth = useAuth()
  const { player } = useGlobalState()
  let dialog!: HTMLDialogElement

  createEffect(() => {
    dialog.showModal()
    // Typing an email must not walk, jump or shuffle the wardrobe.
    const releaseKeys = getHotkeyManager().activateScope('sign-in', { exclusive: true })
    const wasLocked = untrack(player.isLocked)
    if (!wasLocked) player.setLocked(true)
    onCleanup(() => {
      releaseKeys()
      if (!wasLocked) player.setLocked(false)
      signInPrompt.close()
      // Clerk keeps its step in the hash. Bypass the router: nothing on the page changes.
      if (location.hash.startsWith('#/')) {
        History.prototype.replaceState.call(history, history.state, '', location.pathname + location.search)
      }
    })
  })

  return (
    <dialog
      ref={dialog}
      id="signin-modal"
      data-surface="paper"
      aria-labelledby="signin-modal-title"
      aria-describedby="signin-modal-pitch"
      onClose={signInPrompt.close}
    >
      <div class="panel">
        <header>
          <h1 id="signin-modal-title">{TITLE[props.reason]}</h1>
          <button type="button" class="close" aria-label="Close" onClick={() => dialog.close()}>
            <XIcon aria-hidden="true" />
          </button>
        </header>
        <p id="signin-modal-pitch">
          This street is built for PostHog recruiters. With a @posthog.com account I can see you’re here and hop in
          live. Any other account works too.
        </p>
        <Show when={!auth.isSignedIn()} fallback={<p role="status">You’re in. Unlocking the street…</p>}>
          <div class="form">
            <SignIn withSignUp forceRedirectUrl="/main" signUpForceRedirectUrl="/main" />
          </div>
        </Show>
      </div>
    </dialog>
  )
}
