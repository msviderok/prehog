import { createHotkey } from '@tanstack/solid-hotkeys'
import { MapIcon } from 'lucide-solid'
import { createSignal, Show } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { framing } from './framing'
import { StreetMap } from './FramingChrome'
import './minimap.css'

/** The little street for wide screens. Folded up until somebody wants it: "M", or a click. */
export function Minimap() {
  const { interaction, player } = useGlobalState()
  const [open, setOpen] = createSignal(false)
  const shown = () => framing.layout()?.shape === 'wide' && !interaction.isActive()

  // "M" on its own: the manager doesn't call this for Ctrl, Cmd, Alt or Shift with it.
  createHotkey('M', (event) => mayToggle(event) && setOpen((is) => !is), {
    requireReset: true,
    conflictBehavior: 'allow',
    preventDefault: false,
    get enabled() {
      return shown()
    },
  })

  return (
    <Show when={shown()}>
      <div class="minimap" data-surface="scenery" data-interactive="true" data-open={open() ? '' : undefined}>
        <button
          type="button"
          class="chip"
          aria-expanded={open()}
          aria-keyshortcuts="M"
          aria-label="Street map"
          title={open() ? 'Fold up the map' : 'Show the map'}
          onClick={(event) => {
            setOpen((is) => !is)
            // Otherwise Space would press this again instead of jumping.
            if (event.detail > 0) event.currentTarget.blur()
          }}
        >
          <MapIcon aria-hidden="true" />
          <Show when={!open()}>
            <span class="way" aria-hidden="true">
              <i style={{ '--x': `${player.floorPosition().x}cqw` }} />
            </span>
          </Show>
          <kbd aria-hidden="true">M</kbd>
        </button>
        <Show when={open()}>
          <StreetMap />
        </Show>
      </div>
    </Show>
  )
}

/** Not while somebody writes, and not behind a dialog, a menu or a question. */
export function mayToggle(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing) return false
  const target = event.composedPath()[0]
  if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select')))
    return false
  return !document.querySelector('dialog[open], [popover]:popover-open, [role="dialog"][data-open], [role="menu"]')
}
