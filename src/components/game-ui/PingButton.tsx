import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import { ping } from '@/lib/ping'
import { getHotkeyManager } from '@tanstack/solid-hotkeys'
import { cn } from 'cn'
import { useAction } from 'convex-solidjs'
import { BellIcon } from 'lucide-solid'
import { createEffect, createSignal, createUniqueId, onCleanup, Show } from 'solid-js'
import './chrome.css'
import { placePopover } from './placePopover'

const LABEL = {
  idle: () => 'Ping me',
  sending: () => 'Pinging…',
  sent: () => 'Pinged!',
  cooldown: () => `Again in ${ping.secondsLeft()}s`,
  failed: () => 'Ping me',
  not_configured: () => 'Ping me',
}
export const PING_NOTE = {
  idle: '',
  sending: '',
  sent: 'I’ll try to jump in.',
  cooldown: 'I already got your ping. I’ll try to jump in.',
  failed: 'That didn’t go through. Try again.',
  not_configured: 'Pings are switched off right now.',
}

export const PING_QUESTION = {
  title: 'Are you REALLY from PostHog?',
  text: 'Imagine how many pings I get with this button sitting right here.',
}

/** Sends me a Telegram message, after asking if they mean it. Works with and without an account. */
export function PingButton(props: { scene: CurrentScene | 'login'; class?: string; note: 'above' | 'below' }) {
  const pingAdmin = useAction(api.users.pingAdmin)
  const id = createUniqueId()
  const [asking, setAsking] = createSignal(false)
  let button!: HTMLButtonElement
  let popover!: HTMLDivElement

  const busy = () => ping.status() === 'sending' || ping.secondsLeft() > 0
  const send = () => ping.send(() => pingAdmin.mutate({ clientKey: guest.visitorId(), scene: props.scene }))

  const place = () => placePopover(button, popover, props.note)

  createEffect(() => {
    if (!asking()) return
    // Escape and Space belong to the question now, not to the game.
    const releaseKeys = getHotkeyManager().activateScope('ping', { exclusive: true })
    window.addEventListener('resize', place)
    onCleanup(() => {
      releaseKeys()
      window.removeEventListener('resize', place)
    })
  })

  return (
    <span class="relative inline-flex">
      <button
        ref={button}
        type="button"
        class={cn('tabular-nums', props.class)}
        data-ping={ping.status()}
        aria-disabled={busy()}
        aria-haspopup="dialog"
        aria-expanded={asking()}
        // Lets the browser see a click on the button as part of the popover, so it closes instead of reopening.
        popovertarget={busy() ? undefined : id}
        onClick={() => busy() && void send()}
      >
        <BellIcon aria-hidden="true" class="size-4 shrink-0" />
        {LABEL[ping.status()]()}
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        data-surface="scenery"
        data-interactive="true"
        class="ping-ask"
        onToggle={(event) => {
          const open = event.newState === 'open'
          if (open) place()
          setAsking(open)
        }}
      >
        <h2 id={`${id}-title`}>{PING_QUESTION.title}</h2>
        <p id={`${id}-text`}>{PING_QUESTION.text}</p>
        <div class="answers">
          <button
            type="button"
            class="ink-button gold"
            onClick={() => {
              popover.hidePopover()
              void send()
            }}
          >
            Yep, ping him
          </button>
          <button type="button" class="ink-button" autofocus onClick={() => popover.hidePopover()}>
            Just testing
          </button>
        </div>
      </div>
      <span role="status" class="pointer-events-none">
        <Show when={ping.noted() && PING_NOTE[ping.status()]}>
          {(note) => (
            <span
              data-surface="scenery"
              class={cn(
                'absolute right-0 z-1 w-max max-w-56 rounded-base border-[3px] border-ph-pure-black bg-notebook-bg px-3 py-1.5 text-left font-display text-base leading-snug font-semibold whitespace-normal text-ph-pure-black shadow-xs transition-opacity duration-200 ease-out max-sm:max-w-48 max-sm:px-2.5 max-sm:py-1 max-sm:text-sm starting:opacity-0',
                props.note === 'above' ? 'bottom-full mb-2' : 'top-full mt-3',
              )}
            >
              {note()}
            </span>
          )}
        </Show>
      </span>
    </span>
  )
}
