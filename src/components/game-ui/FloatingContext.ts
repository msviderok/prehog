import { createContext, useContext, type Setter } from 'solid-js'

interface FloatingContextValue {
  /** The part of the window that drags it. */
  handleRef: Setter<Element | undefined>
  closePanel(): void
}

export const FloatingContext = createContext<FloatingContextValue>()

export function useFloatingContext() {
  const context = useContext(FloatingContext)
  if (context === undefined) throw new Error('useFloatingContext must be used within a FloatingPanel')
  return context
}
