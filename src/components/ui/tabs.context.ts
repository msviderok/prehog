import { createContext, useContext, type JSX } from 'solid-js'
import type { SetStoreFunction, Store } from 'solid-js/store'
import type { TabsVariants } from './tabs'

interface Items {
  activeTab: number
  hashmap: Record<PropertyKey, number>
  readonly list: number[]
  readonly isPrevDisabled: boolean
  readonly isNextDisabled: boolean
}

export interface TabNavRenderProps {
  orientation: TabsVariants['orientation']
  size: TabsVariants['size']
  class: string
  disabled: boolean
  onStep: () => void
}

export type TabsContext = TabsVariants & {
  items: Store<Items>
  setItems: SetStoreFunction<Items>
  renderPrev?: (props: TabNavRenderProps) => JSX.Element
  renderNext?: (props: TabNavRenderProps) => JSX.Element
}

export const TabsContext = createContext<TabsContext>()

export function useTabsContext() {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error(`useTabsContext must be used within TabsContext.Provider`)
  return ctx
}
