import type { Tabs as TabsPrimitive } from '@msviderok/base-ui-solid/tabs'
import { createContext, useContext } from 'solid-js'
import type { SetStoreFunction, Store } from 'solid-js/store'
import type { TabsVariants } from './tabs'

interface Items {
  activeTab: number
  hashmap: Record<PropertyKey, number>
  readonly list: number[]
  readonly isPrevDisabled: boolean
  readonly isNextDisabled: boolean
}

export type TabsContext = TabsVariants &
  Required<Pick<TabsPrimitive.Root.Props, 'orientation'>> & {
    items: Store<Items>
    setItems: SetStoreFunction<Items>
  }

export const TabsContext = createContext<TabsContext>()

export function useTabsContext() {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error(`useTabsContext must be used within TabsContext.Provider`)
  return ctx
}
