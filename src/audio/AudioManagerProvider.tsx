import { api } from '@/convex/api'
import { useStableQuery } from '@/lib/useStableQuery'
import { createEffect, createMemo, createSignal, on, onCleanup, type ParentProps } from 'solid-js'
import { getSoundBaseRate, SOUNDS } from '.'
import { AudioManagerContext } from './context'

export function AudioManagerProvider(props: ParentProps) {
  const [volume, setVolume] = createSignal(1)
  const { data: isWalking } = useStableQuery(api.gameState.getMyIsWalking, {}, { initialData: false })
  const { data: currentScene } = useStableQuery(api.gameState.currentScene)
  const soundWalking = createMemo(() => {
    const audio = currentScene()?.scene === 'tour' ? SOUNDS.footsteps.stone : SOUNDS.footsteps.concrete
    return { audio }
  })
  createEffect(on(isWalking, (val) => (val ? soundWalking().audio.play() : soundWalking().audio.pause())))

  const { data: isRunning } = useStableQuery(api.gameState.getMyIsRunning, {}, { initialData: false })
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

  const bgMusicSound = SOUNDS.music.oblivion_npc_piano
  const [bgMusic, setBgMusic] = createSignal(false)
  createEffect(
    on(bgMusic, (isPlaying) => {
      if (isPlaying && !bgMusicSound.playing()) bgMusicSound.play()
      else bgMusicSound.stop()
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
      }}
    >
      {props.children}
    </AudioManagerContext.Provider>
  )
}
