import { Tabs as TabsPrimitive } from '@msviderok/base-ui-solid/tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { mergeProps, onCleanup, onMount, Show, splitProps } from 'solid-js'
import { createStore, produce } from 'solid-js/store'
import { KeycapLeft, KeycapRight, type KeycapProps } from './button'
import { Card } from './card'
import { TabsContext, useTabsContext } from './tabs.context'

const tabsListVariants = cva('', {
  variants: {
    variant: {
      default: '',
      line: '',
      scenery: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type TabsVariants = VariantProps<typeof tabsListVariants>

function Tabs(props: TabsPrimitive.Root.Props & TabsVariants) {
  const mergedProps = mergeProps({ variant: 'default' as const, orientation: 'horizontal' as const }, props)
  // const [local, rest] = splitProps(mergedProps, ['class', 'orientation', 'variant', 'value', 'onValueChange'])
  const [items, setItems] = createStore<TabsContext['items']>({
    hashmap: {},
    activeTab: 0,
    get list() {
      return Object.values(this.hashmap) as number[]
    },
    get isPrevDisabled() {
      return this.activeTab === 0
    },
    get isNextDisabled() {
      return this.activeTab === this.list.length - 1
    },
  })

  return (
    <TabsContext.Provider
      value={{
        get variant() {
          return local.variant
        },
        get orientation() {
          return local.orientation
        },
        items,
        setItems,
      }}
    >
      <TabsPrimitive.Root
        data-slot="tabs"
        data-variant={local.variant}
        data-orientation={local.orientation}
        class={cn(
          'group/tabs flex data-horizontal:flex-col gap-0.5',
          local.variant === 'default' && '',
          local.variant === 'line' && '',
          local.variant === 'scenery' && '',
          local.class,
        )}
        value={items.activeTab}
        onValueChange={(v) => setItems('activeTab', v)}
        {...rest}
      />
    </TabsContext.Provider>
  )
}

function TabsList(props: TabsPrimitive.List.Props) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'children'])
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-items-len={ctx.items}
      class={cn(
        'group/tabs-list inline-flex w-min items-center justify-center rounded-lg text-muted-foreground group-data-horizontal/tabs:h-auto group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-coldata-[variant=line]:rounded-none',
        ctx.variant === 'default' && 'bg-muted',
        ctx.variant === 'line' && 'bg-transparent',
        ctx.variant === 'scenery' && 'bg-white grid grid-cols-[auto_1fr_1fr_auto] grid-rows-1',
        local.class,
      )}
      {...rest}
    >
      <Show when={ctx.variant === 'scenery'}>
        <TabPrev />
      </Show>

      {local.children}
      <Show when={ctx.variant === 'scenery'}>
        <TabNext />
      </Show>
    </TabsPrimitive.List>
  )
}

function TabsTrigger(props: TabsPrimitive.Tab.Props) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'value'])

  onMount(() => ctx.setItems('hashmap', local.value, ctx.items.list.length))
  onCleanup(() =>
    ctx.setItems(
      'hashmap',
      produce((draft) => delete draft[local.value]),
    ),
  )

  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      value={ctx.items.hashmap[local.value]}
      class={cn(
        `
        relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-foreground/60 transition-all
        [&_svg]:pointer-events-none
        [&_svg]:shrink-0
        [&_svg:not([class*='size-'])]:size-3.5
        `,

        `
        hover:text-foreground
        focus-visible:outline-hidden
        disabled:pointer-events-none
        disabled:opacity-50
        has-data-[icon=inline-end]:pr-1
        has-data-[icon=inline-start]:pl-1
        aria-disabled:pointer-events-none
        aria-disabled:opacity-50
        dark:text-muted-foreground
        dark:hover:text-foreground
        `,

        `
        group-data-vertical/tabs:w-full
        group-data-vertical/tabs:justify-start
        group-data-vertical/tabs:py-[calc(--spacing(1.25))]
        `,

        `
        group-data-[variant=line]/tabs-list:bg-transparent
        group-data-[variant=line]/tabs-list:rounded-none
        group-data-[variant=line]/tabs-list:h-full
        group-data-[variant=line]/tabs-list:data-[selected=]:bg-tint-card/15
        group-data-[variant=line]/tabs-list:data-[selected=]:border-none
        group-data-[variant=line]/tabs-list:data-[selected=]:text-accent
        group-data-[variant=line]/tabs-list:data-[selected=]:after:bg-accent
        dark:group-data-[variant=line]/tabs-list:rounded-none
        dark:group-data-[variant=line]/tabs-list:data-[selected=]:bg-tint-card/15
        `,

        `
        data-[selected=]:bg-background
        data-[selected=]:text-foreground
        dark:data-[selected=]:border-input
        dark:data-[selected=]:bg-input/30
        dark:data-[selected=]:text-foreground
        `,

        `
        after:absolute
        after:bg-foreground
        after:opacity-10
        after:transition-opacity
        group-data-horizontal/tabs:after:inset-x-0
        group-data-horizontal/tabs:after:-bottom-0.5
        group-data-horizontal/tabs:after:h-0.5
        group-data-vertical/tabs:after:inset-y-0
        group-data-vertical/tabs:after:-right-1
        group-data-vertical/tabs:after:w-0.5
        group-data-[variant=line]/tabs-list:data-[selected=]:after:opacity-100
        `,

        ctx.variant === 'default' && '',
        ctx.variant === 'line' && '',
        ctx.variant === 'scenery' &&
          'text-4xl bg-white rounded-none data-[selected=]:bg-ph-mustard-yellow! text-black! disabled:opacity-100! aria-disabled:opacity-100! h-20 border-y-4 [&:not([data-slot=tabs-trigger]~*)]:border-l-4 border-r-4 data-[selected=]:border-black! p-8',

        local.class,
      )}
      {...rest}
    />
  )
}

function TabsContent(props: TabsPrimitive.Panel.Props) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'value'])
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      value={ctx.items.hashmap[local.value]}
      render={ctx.variant === 'scenery' ? (p) => <Card variant="scenery" {...p} /> : undefined}
      class={cn(
        'flex-1 outline-none h-auto text-black max-w-[unset] py-6',
        ctx.variant === 'default' && '',
        ctx.variant === 'line' && '',
        ctx.variant === 'scenery' && 'w-full',
        local.class,
      )}
      {...rest}
    />
  )
}

export function TabPrev(props: Omit<KeycapProps, 'onPress'> & { onPress?: KeycapProps['onPress'] }) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['disabled', 'onPress'])
  return (
    <KeycapLeft
      size="lg"
      disabled={local.disabled || ctx.items.isPrevDisabled}
      onPress={(...args) => {
        ctx.setItems('activeTab', (idx) => Math.max(0, idx - 1))
        local.onPress?.(...args)
      }}
      {...rest}
    />
  )
}

export function TabNext(props: Omit<KeycapProps, 'onPress'> & { onPress?: KeycapProps['onPress'] }) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['disabled', 'onPress'])
  return (
    <KeycapRight
      size="lg"
      disabled={local.disabled || ctx.items.isNextDisabled}
      onPress={(...args) => {
        ctx.setItems('activeTab', (idx) => Math.min(ctx.items.list.length - 1, idx + 1))
        local.onPress?.(...args)
      }}
      {...rest}
    />
  )
}

export { Tabs, TabsContent, TabsList, tabsListVariants, TabsTrigger }
