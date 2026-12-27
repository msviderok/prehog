import { audioLatency, MAX_AUDIO_LATENCY_MS, MIN_AUDIO_LATENCY_MS } from '@/audio/latency'
import { sound } from '@/audio/sound'
import { cn } from 'cn'
import { HeadphonesIcon, PlayIcon, RotateCcwIcon, SquareIcon, VolumeXIcon } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { createAudioSyncCalibration } from '../createAudioSyncCalibration'

/** User-facing Bluetooth / A/V sync calibration screen inside the phone. */
export function AudioSync() {
  const calibration = createAudioSyncCalibration({ isMuted: () => !sound.on() })

  function handleToggle() {
    if (!calibration.running() && !sound.on()) sound.set(true)
    calibration.toggle()
  }

  return (
    <div class="empty-note">
      <HeadphonesIcon class="size-7 text-foreground/80" aria-hidden="true" />
      <h2>Audio Sync</h2>
      <p class="max-w-[230px] text-center text-xs text-muted-foreground">
        Slide until the dots flash right when you hear each tick.
      </p>

      <Show when={!sound.on()}>
        <button type="button" class="ink-button" data-key="unmute" onClick={() => sound.set(true)}>
          <VolumeXIcon class="size-3.5" aria-hidden="true" />
          Turn sound on
        </button>
      </Show>

      <div class="flex items-center justify-center gap-2.5 py-2" aria-label="Calibration beat indicator">
        <For each={[0, 1, 2, 3]}>
          {(beat) => (
            <span
              class={cn(
                'size-3.5 rounded-full border-2 border-foreground/70',
                calibration.activeBeat() === beat ? 'scale-110 border-accent bg-accent' : 'bg-muted/40',
              )}
            />
          )}
        </For>
      </div>

      <label class="flex w-full max-w-[240px] flex-col gap-1.5 px-2">
        <div class="flex items-center justify-between font-mono text-xs text-foreground tabular-nums">
          <span>Offset</span>
          <span>{audioLatency.offsetMs()} ms</span>
        </div>
        <input
          type="range"
          min={MIN_AUDIO_LATENCY_MS}
          max={MAX_AUDIO_LATENCY_MS}
          step={5}
          value={audioLatency.offsetMs()}
          onInput={(e) => audioLatency.set(Number(e.currentTarget.value))}
          class="h-2 w-full cursor-pointer accent-accent"
        />
      </label>

      <Show when={calibration.reportedMs() !== null}>
        <button
          type="button"
          class="cursor-pointer font-mono text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          onClick={() => {
            const ms = calibration.reportedMs()
            if (ms !== null) audioLatency.set(ms)
          }}
        >
          Use browser {calibration.reportedMs()}ms
        </button>
      </Show>

      <div class="answers">
        <button type="button" class="ink-button" data-key="calibrate" onClick={handleToggle}>
          <Show when={calibration.running()} fallback={<PlayIcon class="size-3.5" aria-hidden="true" />}>
            <SquareIcon class="size-3.5" aria-hidden="true" />
          </Show>
          {calibration.running() ? 'Stop' : 'Calibrate'}
        </button>
        <Show when={audioLatency.offsetMs() > 0}>
          <button type="button" class="ink-button" data-key="reset" onClick={() => audioLatency.reset()}>
            <RotateCcwIcon class="size-3.5" aria-hidden="true" />
            Reset
          </button>
        </Show>
      </div>
    </div>
  )
}
