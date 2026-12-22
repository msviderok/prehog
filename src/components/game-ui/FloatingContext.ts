import { createContext, useContext, type Accessor, type Setter } from 'solid-js'

interface FloatingContextValue {
  /** The part of the window that drags it. */
  handleRef: Setter<Element | undefined>
  closePanel(): void
  /** A sheet on a screen that is taller than wide, instead of a window that can be moved. */
  docked: Accessor<boolean>
  /** A sheet that takes the whole screen, not just the part below the street. */
  full: Accessor<boolean>
  toggleFull(): void
  /** Somebody can read it: not behind the sheet that is on top. */
  visible: Accessor<boolean>
}

export const FloatingContext = createContext<FloatingContextValue>()

export function useFloatingContext() {
  const context = useContext(FloatingContext)
  if (context === undefined) throw new Error('useFloatingContext must be used within a FloatingPanel')
  return context
}
