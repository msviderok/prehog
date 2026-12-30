import { createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import { Favicon } from './Favicon'
import { useBrowserActions } from './HogLink'
import { Icon } from './Icon'
import { allRefs, normalizeUrl, parseUrl, suggestRefs, titleOf, urlOf } from './sites'
import type { PageRef } from './types'

export function Omnibox(props: { page: PageRef; register: (focus: () => void, dismiss: () => boolean) => void }) {
  const browser = useBrowserActions()
  const refs = allRefs(browser.sites)
  const [editing, setEditing] = createSignal(false)
  const [value, setValue] = createSignal('')
  const [selected, setSelected] = createSignal(0)
  const url = () => urlOf(props.page, browser.sites)
  const slash = () => url().indexOf('/')
  const domain = () => (slash() < 0 ? url() : url().slice(0, slash()))
  const path = () => (slash() < 0 ? '' : url().slice(slash()))
  const listId = `hb-sugg-${browser.stageId}`
  const optionId = (index: number) => `${listId}-${index}`
  let input!: HTMLInputElement
  let blurTimer: ReturnType<typeof setTimeout> | undefined

  const suggestions = createMemo(() => suggestRefs(value(), refs, browser.sites))
  const edit = () => {
    clearTimeout(blurTimer)
    setValue(url())
    setSelected(0)
    setEditing(true)
    input.select()
  }
  const dismiss = () => {
    if (!editing()) return false
    clearTimeout(blurTimer)
    setEditing(false)
    return true
  }
  const commit = (suggestion?: PageRef) => {
    const typed = value()
    const ref =
      suggestion ??
      parseUrl(typed, browser.sites) ??
      suggestions()[selected()] ??
      (typed.trim() ? { kind: 'not-found' as const, url: normalizeUrl(typed) } : null)
    dismiss()
    if (ref) browser.navigate(ref)
  }
  props.register(() => {
    input.focus()
    edit()
  }, dismiss)
  onCleanup(() => clearTimeout(blurTimer))

  return (
    <div class="hb-omni" classList={{ 'hb-editing': editing() }}>
      <div class="hb-field">
        <Icon name={editing() || props.page.kind === 'new-tab' ? 'search' : 'lock'} />
        <input
          ref={input}
          aria-label="Address and search"
          autocomplete="off"
          spellcheck={false}
          role="combobox"
          aria-expanded={editing()}
          aria-controls={listId}
          aria-activedescendant={editing() && suggestions().length ? optionId(selected()) : undefined}
          value={editing() ? value() : url()}
          onFocus={edit}
          onClick={() => {
            if (!editing()) edit()
          }}
          onBlur={() => {
            blurTimer = setTimeout(() => {
              if (document.activeElement !== input) dismiss()
            }, 120)
          }}
          onInput={(event) => {
            if (!editing()) setEditing(true)
            setValue(event.currentTarget.value)
            setSelected(0)
          }}
          onKeyDown={(event) => {
            if (!editing()) return
            if (event.key === 'Enter') {
              event.preventDefault()
              commit()
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const count = Math.max(1, suggestions().length)
              setSelected((current) => (current + count + (event.key === 'ArrowDown' ? 1 : -1)) % count)
            }
          }}
        />
        <div class="hb-shown">
          <Show
            when={props.page.kind !== 'new-tab'}
            fallback={<span class="hb-ph">Search posts or type an address</span>}
          >
            <span class="hb-d">{domain()}</span>
            <span class="hb-p">{path()}</span>
          </Show>
        </div>
      </div>
      <Show when={editing()}>
        <div class="hb-menu hb-sugg" role="listbox" id={listId}>
          <For
            each={suggestions()}
            fallback={<div class="hb-empty">No post matches “{value()}”. Press Enter to go to this address.</div>}
          >
            {(ref, index) => (
              <div
                class="hb-row"
                classList={{ 'hb-on': selected() === index() }}
                role="option"
                aria-selected={selected() === index()}
                id={optionId(index())}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => commit(ref)}
              >
                <Favicon {...{ ref }} />
                <span class="hb-tt">{titleOf(ref, browser.sites)}</span>
                <span class="hb-uu">{urlOf(ref, browser.sites)}</span>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
