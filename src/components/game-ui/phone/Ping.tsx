import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import { ping } from '@/lib/ping'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useAction } from 'convex-solidjs'
import { BellIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import { PING_NOTE, PING_QUESTION } from '../PingButton'
import { Note } from './parts'
import { phone } from './phone'

/** Sends me a Telegram message, after asking if they mean it. */
export function Ping() {
  const { gameState } = useGlobalState()
  const pingAdmin = useAction(api.users.pingAdmin)
  const send = () =>
    ping.send(() => pingAdmin.mutate({ clientKey: guest.visitorId(), scene: gameState.currentScene() }))
  const wrong = () => (ping.status() === 'failed' || ping.status() === 'not_configured' ? PING_NOTE[ping.status()] : '')

  return (
    <Show
      when={ping.secondsLeft() > 0}
      fallback={
        <Note
          picture={<BellIcon aria-hidden="true" />}
          title={PING_QUESTION.title}
          text={wrong() || PING_QUESTION.text}
        >
          <button
            type="button"
            class="ink-button gold"
            data-key="ping-yes"
            aria-disabled={ping.status() === 'sending'}
            onClick={() => void send()}
          >
            {ping.status() === 'sending' ? 'Pinging…' : wrong() ? 'Try again' : 'Yep, ping him'}
          </button>
          <button type="button" class="ink-button" data-key="ping-no" onClick={() => phone.back()}>
            Just testing
          </button>
        </Note>
      }
    >
      <Note status picture={<BellIcon aria-hidden="true" />} title="Pinged!" text={PING_NOTE.sent}>
        <button type="button" class="ink-button" data-key="ping-ok" onClick={() => phone.back()}>
          Good
        </button>
        <span class="again">You can ping again in {ping.secondsLeft()}s.</span>
      </Note>
    </Show>
  )
}
