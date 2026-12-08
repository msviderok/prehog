import { Dynamic } from 'solid-js/web'
import { Tabs, TabsContent, TabsList, TabsTrigger, type TabsProps } from '@/components/ui/tabs'
import { KeycapDown, KeycapLeft, KeycapRight, KeycapUp } from './KeycapButton'

/**
 * Game-coupled Tabs wrapper that injects hotkey + audio-backed Keycap buttons
 * for `variant="keycap"` navigation while keeping `src/components/ui/tabs.tsx` pure.
 */
export function KeycapTabs(props: TabsProps) {
  return (
    <Tabs
      renderPrev={(nav) => (
        <Dynamic
          component={nav.orientation === 'horizontal' ? KeycapLeft : KeycapUp}
          class={nav.class}
          size={nav.size}
          disabled={nav.disabled}
          onPress={nav.onStep}
        />
      )}
      renderNext={(nav) => (
        <Dynamic
          component={nav.orientation === 'horizontal' ? KeycapRight : KeycapDown}
          class={nav.class}
          size={nav.size}
          disabled={nav.disabled}
          onPress={nav.onStep}
        />
      )}
      {...props}
    />
  )
}

export { TabsContent, TabsList, TabsTrigger }
