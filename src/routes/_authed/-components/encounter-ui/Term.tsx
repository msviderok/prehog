import { createHotkey } from '@tanstack/solid-hotkeys'
import { createEffect, createSignal, type ParentProps } from 'solid-js'
import { useEncounterUi } from '../interactive-layer/context'

export function Term(props: ParentProps<{ label: string }>) {
  const [open, setOpen] = createSignal(false)
  const { active } = useEncounterUi()
  const toggle = () => setOpen((value) => !value)
  createEffect(() => {
    if (!active()) setOpen(false)
  })
  createHotkey('I', toggle, () => ({ enabled: active(), requireReset: true }))
  return (
    <span
      class="term"
      classList={{ open: open() }}
      role="button"
      tabIndex={0}
      aria-expanded={open()}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setOpen(false)}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        toggle()
      }}
    >
      <span>{props.label}</span>
      <kbd data-typewriter-ignore data-typewriter-key>
        I
      </kbd>
      <span class="mnote" data-typewriter-ignore aria-hidden={!open()}>
        {props.children}
      </span>
    </span>
  )
}
