import { For, Show, splitProps, type JSX, type ParentProps } from 'solid-js'
import { arithmetic } from '../../../engine/src/logic/arithmetic'
import './engine-tools.css'

/** The engine's controls for what the game puts into its panels. The engine has its own Solid, so they can't be shared. */
export function ToolSection(props: ParentProps<{ title?: string; actions?: JSX.Element; changed?: boolean }>) {
  return (
    <section class="tool-section" data-changed={props.changed ? '' : undefined}>
      <Show when={props.title}>
        <header class="tool-head">
          <span>{props.title}</span>
          {props.actions}
        </header>
      </Show>
      <div class="tool-body">{props.children}</div>
    </section>
  )
}

export function ToolButton(
  props: JSX.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'warn' | 'ghost'; icon?: boolean },
) {
  const [own, rest] = splitProps(props, ['variant', 'icon'])
  return (
    <button
      type="button"
      {...rest}
      class="tool-button"
      data-variant={own.variant}
      data-icon={own.icon ? '' : undefined}
    />
  )
}

export function ToolChoice<T extends string | number>(props: {
  label: string
  value: T | undefined
  options: readonly (readonly [value: T, name: string])[]
  columns?: number
  disabled?: boolean
  picture?: (value: T) => JSX.Element
  change: (value: T) => void
}) {
  return (
    <div
      class="tool-choice"
      role="group"
      aria-label={props.label}
      data-columns={props.columns ? '' : undefined}
      data-pictures={props.picture ? '' : undefined}
      style={{ '--columns': props.columns }}
    >
      <For each={props.options}>
        {([value, name]) => (
          <ToolButton
            aria-pressed={props.value === value}
            disabled={props.disabled}
            onClick={() => props.change(value)}
          >
            {props.picture?.(value)}
            {name}
          </ToolButton>
        )}
      </For>
    </div>
  )
}

export function ToolCheck(props: { label: string; checked: boolean; change: (checked: boolean) => void }) {
  return (
    <label class="tool-check">
      {props.label}
      <input type="checkbox" checked={props.checked} onChange={(event) => props.change(event.currentTarget.checked)} />
    </label>
  )
}

export function ToolSlider(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onInput: (value: number) => void
}) {
  const set = (value: number) => {
    const next = Math.min(props.max, Math.max(props.min, Number(value.toFixed(4))))
    if (next !== props.value) props.onInput(next)
  }
  let left = false
  return (
    <div class="tool-sl">
      <span title={props.label}>{props.label}</span>
      <input
        type="range"
        aria-label={props.label}
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        style={{ '--at': `${((props.value - props.min) / (props.max - props.min)) * 100}%` }}
        onInput={(event) => props.onInput(Number(event.currentTarget.value))}
      />
      <span class="tool-num">
        <input
          aria-label={`${props.label} value`}
          value={props.value}
          onFocus={(event) => {
            left = false
            event.currentTarget.select()
          }}
          onBlur={(event) => {
            const typed = arithmetic(event.currentTarget.value)
            if (!left && typed !== undefined) set(typed)
            event.currentTarget.value = String(props.value)
          }}
          // Not delegated: the engine keeps keys from the document while it is open.
          on:keydown={(event) => {
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              left = event.key === 'Escape'
              event.currentTarget.blur()
            }
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            const by = props.step * (event.shiftKey ? 10 : 1) * (event.key === 'ArrowUp' ? 1 : -1)
            set((arithmetic(event.currentTarget.value) ?? props.value) + by)
            event.currentTarget.value = String(props.value)
          }}
        />
        <Show when={props.unit}>
          <span>{props.unit}</span>
        </Show>
      </span>
    </div>
  )
}
