import { createSignal, onCleanup, Show } from 'solid-js'
import type { ActionTooltipController } from './ActionTooltip'
import { useBrowserActions } from './HogLink'

export function SettingsMenu(props: {
  actionTooltip: ActionTooltipController
  sidebar: boolean
  toggleSidebar: () => boolean
  dark: boolean
  toggleDark: () => void
}) {
  const browser = useBrowserActions()
  const label = `hb-sbl-${browser.stageId}`
  const darkLabel = `hb-dkl-${browser.stageId}`
  const [visible, setVisible] = createSignal(false)
  let hovered = false
  let focused = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const hide = () => {
    clearTimeout(timer)
    timer = undefined
    setVisible(false)
    props.actionTooltip.release(hide)
  }
  const show = () => {
    props.actionTooltip.claim(hide)
    setVisible(true)
  }
  const hideWhenIdle = () => {
    if (!hovered && !focused && timer === undefined) hide()
  }
  onCleanup(hide)

  const toggle = () => {
    clearTimeout(timer)
    if (!props.toggleSidebar()) {
      hide()
      return
    }
    show()
    timer = setTimeout(() => {
      timer = undefined
      hideWhenIdle()
    }, 1600)
  }
  return (
    <div class="hb-menu hb-settings" role="dialog" aria-label="Browser settings">
      <div class="hb-mh">Settings</div>
      <div
        class="hb-setrow"
        onClick={toggle}
        onPointerEnter={() => {
          hovered = true
          if (props.sidebar) show()
        }}
        onPointerLeave={() => {
          hovered = false
          hideWhenIdle()
        }}
      >
        <div class="hb-lab">
          <b id={label}>Use sidebar</b>
          <small>List every post next to the page.</small>
        </div>
        <button
          type="button"
          class="hb-switch"
          role="switch"
          aria-checked={props.sidebar}
          aria-labelledby={label}
          onFocus={(event) => {
            focused = event.currentTarget.matches(':focus-visible')
            if (focused && props.sidebar) show()
          }}
          onBlur={() => {
            focused = false
            hideWhenIdle()
          }}
        />
        <Show when={props.sidebar && visible()}>
          <span class="hb-tip" data-surface="hud">
            Oooh, so niche.
          </span>
        </Show>
      </div>
      <div class="hb-setrow" onClick={() => props.toggleDark()}>
        <div class="hb-lab">
          <b id={darkLabel}>Dark mode</b>
          <small>Lights out for every site.</small>
        </div>
        <button type="button" class="hb-switch" role="switch" aria-checked={props.dark} aria-labelledby={darkLabel} />
      </div>
    </div>
  )
}
