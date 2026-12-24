import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { useMutation, useQuery } from 'convex-solidjs'
import { createSignal } from 'solid-js'
import { openWindows, CALL } from './openWindows'
import { phone } from './phone/phone'

/** The "Call" button of a chat. It also leads back to a call with the same person. */
export function useCallWith(userId: () => Id<'users'>) {
  const { data: them } = useQuery(api.activeCall.findTheirUser, {})
  const initCall = useMutation(api.calls.initCall)
  const [failed, setFailed] = createSignal(false)
  const isOn = () => them()?._id === userId()

  return {
    isOn,
    /** They are talking to somebody else, or you are. */
    failed,
    busy: initCall.isLoading,
    async press() {
      setFailed(false)
      if (!isOn()) {
        try {
          // The phone shows it, so it needs no place. 0, 0 is "somewhere" for when it moves into a window.
          await initCall.mutateAsync({ x: 0, y: 0, userId: userId() })
        } catch (error) {
          console.warn('Could not start the call', error)
          return void setFailed(true)
        }
      }
      if (phone.callPlace() === 'classic') openWindows.raise(CALL)
      else if (phone.isOpen()) phone.go({ app: 'call' })
      else phone.open({ app: 'call' })
    },
  }
}

export const CALL_FAILED = 'That didn’t work. One of you may be on another call.'
