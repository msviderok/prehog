import { createEffect, createSignal, onCleanup } from 'solid-js'
import { phone } from './phone'

/** The time on the phone. It only runs while the phone is out. */
export function useClock() {
  const time = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const [now, setNow] = createSignal(time())
  createEffect(() => {
    if (!phone.isOpen()) return
    setNow(time())
    const timer = setInterval(() => setNow(time()), 5000)
    onCleanup(() => clearInterval(timer))
  })
  return now
}
