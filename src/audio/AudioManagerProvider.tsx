import { api } from '@/convex/api'
import { useStableQuery } from '@/lib/useStableQuery'
import { guest } from '@/lib/guest'
import { useConvexClerkAuth } from '@/routes/-components/ConvexClerkProvider'
import { createEffect, createMemo, createSignal, mergeProps, on, onCleanup, type ParentProps } from 'solid-js'
import { getSoundBaseRate, SOUNDS } from '.'
import { AudioManagerContext } from './context'

export function AudioManagerProvider(props: ParentProps) {
  const [volume, setVolume] = createSignal(1)
  const auth = useConvexClerkAuth()
  const saved = {
    get enabled() {
      return auth.isAuthenticated() && !guest.playing()
    },
  }
  // A guest's steps never reach Convex, so the game reports them here directly.
  const [guestSteps, setGuestSteps] = createSignal({ walking: false, running: false })
  const { data: savedIsWalking } = useStableQuery(
    api.gameState.getMyIsWalking,
    {},
    mergeProps(saved, { initialData: false }),
  )
  const isWalking = createMemo(() => (guest.playing() ? guestSteps().walking : savedIsWalking()))
  const { data: currentScene } = useStableQuery(api.gameState.currentScene, {}, saved)
  const soundWalking = createMemo(() => {
    const audio = currentScene()?.scene === 'tour' ? SOUNDS.footsteps.stone : SOUNDS.footsteps.concrete
    return { audio }
  })
  createEffect(on(isWalking, (val) => (val ? soundWalking().audio.play() : soundWalking().audio.pause())))

  const { data: savedIsRunning } = useStableQuery(
    api.gameState.getMyIsRunning,
    {},
    mergeProps(saved, { initialData: false }),
  )
  const isRunning = createMemo(() => (guest.playing() ? guestSteps().running : savedIsRunning()))
  const soundFire = SOUNDS.effects.fire
  createEffect(
    on(isRunning, (val) => {
      const audio = soundWalking().audio
      audio.rate(getSoundBaseRate(audio) * (val ? 2 : 1))
      if (val) {
        soundFire.play()
      } else {
        soundFire.stop()
      }
    }),
  )

  const bgMusicSound = SOUNDS.music.prehog_loop_1
  const [bgMusic, setBgMusic] = createSignal(false)
  createEffect(
    on(bgMusic, (isPlaying) => {
      if (isPlaying) {
        if (!bgMusicSound.playing()) bgMusicSound.play()
      } else {
        bgMusicSound.stop()
      }
    }),
  )

  onCleanup(() => {
    if (bgMusicSound.playing()) bgMusicSound.stop()
  })

  return (
    <AudioManagerContext.Provider
      value={{
        volume,
        setVolume,
        bgMusic,
        setBgMusic,
        setGuestSteps,
      }}
    >
      {props.children}
    </AudioManagerContext.Provider>
  )
}
