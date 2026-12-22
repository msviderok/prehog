import type { api } from '@/convex/api'
import type { FunctionReturnType } from 'convex/server'
import { createSignal } from 'solid-js'

type PingResult = FunctionReturnType<typeof api.users.pingAdmin>
export type PingStatus = 'idle' | 'sending' | 'sent' | 'cooldown' | 'failed' | 'not_configured'

const COOLDOWN_S = 60
const NOTE_MS = 5000
const TIMEOUT_MS = 15_000

export function createPing() {
  const [status, setStatus] = createSignal<PingStatus>('idle')
  const [secondsLeft, setSecondsLeft] = createSignal(0)
  const [noted, setNoted] = createSignal(false)
  let countdown: ReturnType<typeof setInterval> | undefined
  let noteTimer: ReturnType<typeof setTimeout> | undefined

  function showNote() {
    clearTimeout(noteTimer)
    setNoted(true)
    noteTimer = setTimeout(() => {
      setNoted(false)
      setStatus((now) => (now === 'sent' ? 'cooldown' : now === 'cooldown' || now === 'sending' ? now : 'idle'))
    }, NOTE_MS)
  }

  function wait(seconds: number) {
    clearInterval(countdown)
    const readyAt = Date.now() + seconds * 1000
    setSecondsLeft(seconds)
    countdown = setInterval(() => {
      const left = Math.ceil((readyAt - Date.now()) / 1000)
      setSecondsLeft(Math.max(0, left))
      if (left > 0) return
      clearInterval(countdown)
      setStatus('idle')
    }, 250)
  }

  return {
    status,
    secondsLeft,
    /** Whether the longer explanation is still up. */
    noted,
    async send(request: () => Promise<PingResult>) {
      if (status() === 'sending') return
      if (secondsLeft() > 0) return showNote()
      setNoted(false)
      setStatus('sending')
      let timeout: ReturnType<typeof setTimeout> | undefined
      try {
        // Offline, Convex would hold on to the request and wait.
        const result = await Promise.race([
          request(),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new Error('Timed out')), TIMEOUT_MS)
          }),
        ])
        if (result.ok) {
          setStatus('sent')
          wait(COOLDOWN_S)
        } else if (result.reason === 'cooldown') {
          setStatus('cooldown')
          wait(result.retryAfter)
        } else setStatus(result.reason)
      } catch (error) {
        console.warn('Ping failed', error)
        setStatus('failed')
      } finally {
        clearTimeout(timeout)
      }
      showNote()
    },
  }
}

/** One for the whole page: pinging from the sign-in screen still counts once the game is open. */
export const ping = createPing()
