import { XIcon } from 'lucide-solid'
import { Show, useContext, type JSX, type ParentProps } from 'solid-js'
import { FloatingContext } from './FloatingContext'

/** The title bar of a chat or a call. It drags the window, except where its buttons are. */
export function WindowBar(props: ParentProps<{ buttons?: JSX.Element; onClose?: () => void }>) {
  // A call on the whole screen has nowhere to go.
  const window = useContext(FloatingContext)
  return (
    <header ref={window?.handleRef} class="window-bar">
      {props.children}
      <Show when={props.buttons || props.onClose}>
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
      </Show>
    </header>
  )
}
