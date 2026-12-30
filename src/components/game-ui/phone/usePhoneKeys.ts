import { getHotkeyManager } from '@tanstack/solid-hotkeys'
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { engine } from '../engine'
import { aim, controls, focusOn, move, trapTab, WAYS } from './focus'
import { phone } from './phone'

/** Not while somebody writes, and not behind a dialog, a menu or a question. */
export function mayToggle(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing) return false
  const target = event.composedPath()[0]
  if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select')))
    return false
  return !document.querySelector('dialog[open], [popover]:popover-open, [role="dialog"][data-open], [role="menu"]')
}

const isField = (el: Element | null) => !!el?.matches('textarea, input')

/**
 * The keyboard while the phone is out, and the keys that take it out. `root` is the phone, `fullCall` the call that
 * takes the whole screen.
 */
export function usePhoneKeys(root: () => HTMLElement | undefined, fullCall: () => HTMLElement | undefined) {
  /** Keys act on the street when they come up. The one that put the phone away must not. */
  const [last, setLast] = createSignal<string>()

  createEffect(() => {
    if (!phone.hasKeys() && last() === undefined) return
    const release = getHotkeyManager().activateScope('phone', { exclusive: true })
    onCleanup(release)
  })

  function closed(event: KeyboardEvent): boolean {
    if (phone.hasKeys()) {
      const call = fullCall()
      if (!call || document.querySelector('[role="menu"]')) return false
      if (event.key === 'Escape') {
        phone.setCallPlace('phone')
        phone.open({ app: 'call' })
        return true
      }
      if (event.key === 'Tab') trapTab(call, event)
      return false
    }
    if (!phone.available() || !mayToggle(event) || event.shiftKey) return false
    const key = event.key.toLowerCase()
    const free = document.activeElement === document.body || document.activeElement === null
    if (key === 'm') return phone.open({ app: 'map' })
    return (key === 'p' || (key === 'tab' && free)) && phone.open()
  }

  function opened(event: KeyboardEvent, el: HTMLElement): boolean {
    const active = document.activeElement
    const key = event.key.toLowerCase()
    // They want to walk on, or just out of it. Either way the scan is over.
    if (phone.route().app === 'scan' && !isField(active) && (WAYS[key] || key === 'escape')) {
      phone.close()
      return true
    }
    const inside = el.contains(active)
    // A chat in a window, or a menu that hangs in another place.
    if (!inside && active && active !== document.body) return false
    // In Edit the keys are the engine's, until somebody is on the phone.
    if (!inside && engine.isEditing()) return false
    if (document.querySelector('[role="menu"]')) return false
    if (phone.keysWait()) return true
    if (key === 'tab') {
      trapTab(el, event)
      return false
    }
    if (isField(active)) {
      if (key !== 'escape') return false
      const messages = el.querySelector<HTMLElement>('.messages')
      if (messages) aim(messages)
      else (active as HTMLElement).blur()
      return true
    }
    const way = WAYS[key]
    if (way) move(el, way)
    else if (key === 'escape') phone.back()
    else if (key === 'p') event.repeat || phone.close()
    else if (key === 'm') phone.go({ app: 'map' })
    else if (key === 'e') event.repeat || press(el, inside ? (active as HTMLElement) : undefined)
    else return key === ' ' && !active?.matches('button, a')
    return true
  }

  function press(el: HTMLElement, active: HTMLElement | undefined) {
    if (!active) focusOn(el)
    else if (active.matches('.messages')) controls(el).find(isField)?.focus()
    else if (active.matches('[data-scroller]')) move(el, 'down')
    else active.click()
  }

  onMount(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      const el = root()
      const before = phone.hasKeys()
      const taken = phone.isOpen() ? !!el && opened(event, el) : closed(event)
      if (!taken) return
      event.preventDefault()
      event.stopPropagation()
      if (before && !phone.hasKeys()) setLast(event.code)
    }
    // Only after everybody else has seen that it came up.
    const letGo = () => setTimeout(() => setLast(undefined))
    const onKeyUp = (event: KeyboardEvent) => event.code === last() && letGo()
    // Enter and Space press a button by themselves, so a phone they put away is not known here.
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', letGo)
    onCleanup(() => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', letGo)
    })
  })
}
