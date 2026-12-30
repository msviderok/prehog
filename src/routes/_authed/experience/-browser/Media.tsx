import { sound } from '@/audio/sound'
import { createSignal, Show, type JSX } from 'solid-js'
import { Icon } from './Icon'
import type { MediaSlot } from './types'

const fill: JSX.CSSProperties = {
  position: 'absolute',
  inset: '0',
  width: '100%',
  height: '100%',
  'object-fit': 'contain',
}

function Video(props: { src: string; caption: string }) {
  const [muted, setMuted] = createSignal(true)
  return (
    <>
      <video
        style={fill}
        src={props.src}
        autoplay
        loop
        muted={muted() || !sound.on()}
        playsinline
        aria-label={props.caption}
      />
      <Show when={sound.on()}>
        <button
          type="button"
          class="hb-nb"
          style={{
            position: 'absolute',
            right: '8px',
            bottom: '8px',
            width: 'auto',
            padding: '0 8px',
          }}
          onClick={() => setMuted(!muted())}
        >
          {muted() ? 'Unmute' : 'Mute'}
        </button>
      </Show>
    </>
  )
}

export function MediaFigure(props: { slot: MediaSlot; hero?: boolean }) {
  return (
    <Show when={props.slot.src || !props.hero || import.meta.env.DEV}>
      <figure class="hb-media" classList={{ 'hb-hero-media': props.hero }}>
        <div
          class="hb-mbox"
          style={{
            'aspect-ratio': props.slot.aspect.replace(':', ' / '),
            'border-style': props.slot.src ? 'solid' : undefined,
            'border-color': props.slot.src ? 'transparent' : undefined,
          }}
        >
          <Show
            when={props.slot.src}
            fallback={
              <>
                <Icon name="img" />
                <Show when={import.meta.env.DEV}>
                  <div class="hb-todo">
                    <b>TODO media</b>
                    <br />
                    {props.slot.todo}
                  </div>
                </Show>
              </>
            }
          >
            {(src) => (
              <Show
                when={props.slot.kind === 'video'}
                fallback={<img src={src()} alt={props.slot.caption} loading="lazy" style={fill} />}
              >
                <Video src={src()} caption={props.slot.caption} />
              </Show>
            )}
          </Show>
        </div>
        <Show when={props.slot.caption}>
          <figcaption>{props.slot.caption}</figcaption>
        </Show>
      </figure>
    </Show>
  )
}

export function hasThumb(slot: MediaSlot | null) {
  return Boolean(slot && (slot.src || import.meta.env.DEV))
}

export function MediaThumb(props: { slot: MediaSlot | null; aspect: '16 / 10' | '16 / 9' }) {
  return (
    <Show when={hasThumb(props.slot)}>
      <div class="hb-mbox" style={{ 'aspect-ratio': props.aspect }}>
        <Show
          when={props.slot?.src && props.slot.kind !== 'video' ? props.slot.src : null}
          fallback={<Icon name="img" />}
        >
          {(src) => (
            <img src={src()} alt={props.slot!.caption} loading="lazy" style={{ ...fill, 'object-fit': 'cover' }} />
          )}
        </Show>
      </div>
    </Show>
  )
}
