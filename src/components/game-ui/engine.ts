import { createSignal } from 'solid-js'

const [isOpen, setOpen] = createSignal(false)
const [enter, setEnter] = createSignal<() => void>()

/** The layout engine, for the phone that opens it. `EngineToggle` does the work. */
export const engine = {
  isOpen,
  setOpen,
  /** How to open it. Only there for admins on a big enough screen. */
  enter,
  offer: (open: (() => void) | undefined) => void setEnter(() => open),
}
