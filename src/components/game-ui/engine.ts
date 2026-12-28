import { createSignal } from 'solid-js'
import type { Tool } from '../../../engine/src/host'

const [isOpen, setOpen] = createSignal(false)
const [element, setElement] = createSignal<HTMLElement>()
const [tool, setTool] = createSignal<Tool | null>(null)
const [shown, setShown] = createSignal({ hitboxes: false, readouts: false })
const [isPreview, setPreview] = createSignal(false)
const [phoneOut, setPhoneOut] = createSignal(false)
/** Where the scene with the player is on the canvas, in px from its top left corner. */
const [camera, setCamera] = createSignal<{ x: number; y: number; zoom: number }>()
const [enter, setEnter] = createSignal<() => void>()

/** The layout engine, for the phone that opens it. `EngineToggle` does the work. */
export const engine = {
  isOpen,
  setOpen,
  /** The engine's element while it is open. `EngineTools` renders into it. */
  element,
  setElement,
  /** Which of the game's own tools the engine shows. */
  tool,
  setTool,
  /** What the game shows about itself. */
  shown,
  setShown,
  setPreview,
  /** Open with its canvas. Not while it shows the game as it is on a desktop, tablet or phone. */
  isEditing: () => isOpen() && !isPreview(),
  /** Whether the engine asked for the phone. Without that it stays in the pocket while the engine is open. */
  phoneOut,
  setPhoneOut,
  camera,
  setCamera,
  /** How to open it. Only there for admins on a big enough screen. */
  enter,
  offer: (open: (() => void) | undefined) => void setEnter(() => open),
}
