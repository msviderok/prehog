import { Button } from '@/components/ui/button'
import { Portal } from 'solid-js/web'
import { trialEvent, type FootstepTrial } from '../../engine-bridge/footstep-trial'
import { sound } from './sound'
import { api } from '@/convex/api'
import { useStableQuery } from '@/lib/useStableQuery'
import { guest } from '@/lib/guest'
import { useConvexClerkAuth } from '@/routes/-components/ConvexClerkProvider'
import { Show, createEffect, createMemo, createSignal, mergeProps, on, onCleanup, type ParentProps } from 'solid-js'
import { getSoundBaseRate, SOUNDS } from '.'
import { AudioManagerContext, type FootstepLiveReadout, type FootstepSpatial } from './context'
import { DEFAULT_FOOTSTEP_SETTINGS, footstepVolumeForDepth, type FootstepSettings } from './footsteps'

export function AudioManagerProvider(props: ParentProps) {
  const [volume, setVolume] = createSignal(1)
  const auth = useConvexClerkAuth()
  const saved = {
    get enabled() {
      return auth.isAuthenticated() && !guest.playing()
    },
  }
  // A guest's steps never reach Convex, so the game reports them here directly.
  const [guestSteps, setGuestSteps] = createSignal({ walking: false, running: false, scene: 'main' as CurrentScene })
  const { data: savedIsWalking } = useStableQuery(
    api.gameState.getMyIsWalking,
    {},
    mergeProps(saved, { initialData: false }),
  )
  const isWalking = createMemo(() => (guest.playing() ? guestSteps().walking : savedIsWalking()))
  const { data: currentScene } = useStableQuery(api.gameState.currentScene, {}, saved)
  const walkingScene = createMemo(() => (guest.playing() ? guestSteps().scene : currentScene()?.scene))
  const soundWalking = createMemo(() => {
    const audio = walkingScene() === 'experience' ? SOUNDS.footsteps.stone : SOUNDS.footsteps.concrete
    return { audio }
  })
  const [footstepSettings, setFootstepSettings] = createSignal<FootstepSettings>(DEFAULT_FOOTSTEP_SETTINGS)
  type FootstepAudio = (typeof SOUNDS.footsteps)[keyof typeof SOUNDS.footsteps]
  let lastFootstepSpatial: FootstepSpatial = { panNormalized: 0, depthT: 1 }
  let appliedFootstep: { audio: FootstepAudio; volume: number; pan: number } | undefined
  function applyFootstepSpatial(audio: FootstepAudio, force = false) {
    const settings = footstepSettings()
    const nextVolume = footstepVolumeForDepth(lastFootstepSpatial.depthT, settings)
    const nextPan = lastFootstepSpatial.panNormalized * settings.maxPan
    if (
      !force &&
      appliedFootstep &&
      appliedFootstep.audio === audio &&
      appliedFootstep.volume === nextVolume &&
      appliedFootstep.pan === nextPan
    ) {
      return
    }
    appliedFootstep = { audio, volume: nextVolume, pan: nextPan }
    audio.volume(nextVolume)
    audio.stereo(nextPan)
  }
  function getFootstepReadout(): FootstepLiveReadout {
    const settings = footstepSettings()
    return {
      volume: footstepVolumeForDepth(lastFootstepSpatial.depthT, settings),
      pan: lastFootstepSpatial.panNormalized * settings.maxPan,
      depthT: lastFootstepSpatial.depthT,
    }
  }
  function updateFootstepSettings(patch: Partial<FootstepSettings>) {
    setFootstepSettings((prev) => ({ ...prev, ...patch }))
    applyFootstepSpatial(soundWalking().audio, true)
  }
  function resetFootstepSettings() {
    setFootstepSettings(DEFAULT_FOOTSTEP_SETTINGS)
    applyFootstepSpatial(soundWalking().audio, true)
  }
  function setFootstepSpatial(spatial: FootstepSpatial) {
    lastFootstepSpatial = spatial
    syncSpatial()
    applyFootstepSpatial(soundWalking().audio)
  }
  const { data: savedIsRunning } = useStableQuery(
    api.gameState.getMyIsRunning,
    {},
    mergeProps(saved, { initialData: false }),
  )
  const isRunning = createMemo(() => (guest.playing() ? guestSteps().running : savedIsRunning()))
  const [frozen, setFrozen] = createSignal(false)
  const [trial, setTrial] = createSignal<FootstepTrial>()
  const [original, setOriginal] = createSignal(false)
  const candidate = () => (original() ? undefined : trial())
  function replaceTrial(next?: FootstepTrial) {
    trial()?.dispose()
    setTrial(next)
    setOriginal(false)
  }
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    const syncFreeze = () => setFrozen(document.documentElement.hasAttribute('data-frozen'))
    const observer = new MutationObserver(syncFreeze)
    observer.observe(document.documentElement, { attributeFilter: ['data-frozen'] })
    syncFreeze()
    const receive = (event: Event) => {
      if (!(event instanceof CustomEvent)) return
      event.preventDefault()
      replaceTrial(event.detail)
    }
    window.addEventListener(trialEvent, receive)
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener(trialEvent, receive)
      trial()?.dispose()
    })
  }
  function syncSpatial() {
    const player = candidate()
    if (!player) return
    const { volume, pan } = getFootstepReadout()
    // It was asked for in the engine, so it is heard even while the game is muted.
    player.spatial(volume, pan)
  }
  createEffect(() => {
    const audio = soundWalking().audio
    const player = candidate()
    if (isWalking() && !player && !frozen()) {
      applyFootstepSpatial(audio, true)
      if (!audio.playing()) audio.play()
    } else audio.pause()
    onCleanup(() => audio.pause())
  })
  createEffect(() => {
    const audio = soundWalking().audio
    audio.rate(getSoundBaseRate(audio) * (isRunning() ? 2 : 1))
    trial()?.move(!frozen() && !original() && !!isWalking(), !!isRunning())
  })
  createEffect(syncSpatial)
  const soundFire = SOUNDS.effects.fire
  createEffect(
    on(isRunning, (val) => {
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
    soundWalking().audio.pause()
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
        footstepSettings,
        updateFootstepSettings,
        resetFootstepSettings,
        setFootstepSpatial,
        getFootstepReadout,
      }}
    >
      {props.children}
      {import.meta.env.DEV && (
        <Show when={trial()}>
          <Portal>
            <div
              class="fixed top-3 left-3 flex items-center gap-1 rounded-base border border-border bg-card p-1 text-foreground"
              style={{ 'z-index': 'calc(var(--z-tooltip) + 2)' }}
              role="group"
              aria-label="Footstep trial"
            >
              <Button
                size="sm"
                variant={original() ? 'default' : 'ghost'}
                aria-pressed={original()}
                onClick={() => setOriginal(true)}
              >
                Original
              </Button>
              <Button
                size="sm"
                variant={!original() ? 'default' : 'ghost'}
                aria-pressed={!original()}
                onClick={() => setOriginal(false)}
              >
                Candidate
              </Button>
              <Button size="sm" variant="outline" onClick={() => replaceTrial()}>
                Reset
              </Button>
              <Show when={!sound.on()}>
                <Button size="sm" onClick={() => sound.set(true)}>
                  Unmute
                </Button>
              </Show>
            </div>
          </Portal>
        </Show>
      )}
    </AudioManagerContext.Provider>
  )
}
