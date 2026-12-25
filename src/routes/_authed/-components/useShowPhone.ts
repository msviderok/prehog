import { engine } from '@/components/game-ui/engine'
import { phone } from '@/components/game-ui/phone/phone'
import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import { useMutation } from 'convex-solidjs'
import { createEffect } from 'solid-js'

/** Tells the others when the phone is out. Once at the start too, in case the page was closed with the phone out. */
export function useShowPhone() {
  const setPhoneOut = useMutation(api.gameState.setPhoneOut)
  createEffect(() => {
    const out = phone.isOpen() && !engine.isOpen()
    if (!guest.playing()) void setPhoneOut.mutate({ out })
  })
}
