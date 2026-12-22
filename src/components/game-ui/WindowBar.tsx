import { Maximize2Icon, Minimize2Icon, PictureInPicture2Icon, XIcon } from 'lucide-solid'
import { Show, type JSX, type ParentProps } from 'solid-js'
import { useFloatingContext } from './FloatingContext'

/** The title bar of a chat or a call. It drags the window, except where its buttons are. */
export function WindowBar(props: ParentProps<{ buttons?: JSX.Element; onClose?: () => void }>) {
  const { handleRef } = useFloatingContext()
  return (
    <header ref={handleRef} class="window-bar">
      {props.children}
      <div class="buttons" data-no-drag="true">
        {props.buttons}
        <Show when={props.onClose}>
          {(onClose) => (
            <button type="button" class="window-button" aria-label="Close" onClick={() => onClose()()}>
              <XIcon aria-hidden="true" />
            </button>
          )}
        </Show>
      </div>
    </header>
  )
}

/** Sheets only: between the part of the screen below the street and all of it. */
export function FullScreenButton(props: { class: string; shrinkLabel: string; call?: boolean }) {
  const { full, toggleFull } = useFloatingContext()
  const label = () => (full() ? props.shrinkLabel : 'Full screen')
  return (
    <button type="button" class={props.class} aria-label={label()} title={label()} onClick={toggleFull}>
      <Show when={full()} fallback={<Maximize2Icon aria-hidden="true" />}>
        <Show when={props.call} fallback={<Minimize2Icon aria-hidden="true" />}>
          <PictureInPicture2Icon aria-hidden="true" />
        </Show>
      </Show>
    </button>
  )
}
