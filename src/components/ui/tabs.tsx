import { defaultProps } from '@/lib/utils'
import { Tabs as TabsPrimitive } from '@msviderok/base-ui-solid/tabs'
import { cn } from 'cn'
import { onCleanup, onMount, splitProps } from 'solid-js'
import { createStore, produce } from 'solid-js/store'
import { Dynamic } from 'solid-js/web'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { KeycapDown, KeycapLeft, KeycapRight, KeycapUp, type KeycapProps } from './button'
import { TabsContext, useTabsContext } from './tabs.context'
import { Card, type CardProps } from './card'

const tabsVariants = tv({
  slots: {
    base: 'flex size-full',
    list: 'inline-flex size-min items-center justify-center',
    innerList: 'flex',
    trigger:
      "relative inline-flex items-center justify-center rounded-base bg-white whitespace-nowrap text-black focus-visible:outline-hidden disabled:pointer-events-none has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none data-[selected=]:border-black data-[selected=]:bg-ph-mustard-yellow! [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
    content: 'tabs-content flex-1 text-black outline-none',
    buttonPrev: 'border-black [--s:0]',
    buttonNext: 'border-black [--s:0]',
  },
  variants: {
    size: {
      default: {
        base: '',
        list: 'gap-4 p-2',
        innerList: 'gap-4',
        trigger: 'h-16 gap-2 border-3 p-6 text-2xl',
        content: 'h-auto w-full max-w-[unset] py-6',
        buttonPrev: 'border-3',
        buttonNext: 'border-3',
      },
      sm: {
        base: '',
        list: 'gap-2 p-2',
        innerList: 'gap-2',
        trigger: 'h-12 gap-1.5 border-2 p-4 text-xl',
        buttonPrev: 'size-12 border-2',
        buttonNext: 'size-12 border-2',
      },
    },
    orientation: {
      horizontal: {
        base: 'flex-col gap-8',
        list: 'grid h-auto w-min grid-cols-[auto_1fr_auto] grid-rows-1',
        innerList: 'flex flex-row',
        trigger: 'flex-1',
        buttonPrev: '',
        buttonNext: '',
      },
      vertical: {
        base: 'flex-row gap-0 rounded-base shadow-md',
        list: 'grid h-full grid-rows-[auto_1fr_auto] rounded-l-base bg-shade-ph-light-beige/10',
        innerList: 'flex w-min flex-col gap-0',
        trigger: 'w-12 flex-none not-first:rounded-t-none not-last:rounded-b-none not-last:border-b-0',
        buttonPrev: '',
        buttonNext: '',
      },
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
    size: 'default',
  },
})

export type TabsVariants = VariantProps<typeof tabsVariants>

function Tabs(componentProps: TabsPrimitive.Root.Props & TabsVariants) {
  const props = defaultProps(componentProps, tabsVariants.defaultVariants)
  const [local, rest] = splitProps(props, ['class', 'orientation', 'value', 'onValueChange', 'size'])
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
        get size() {
          return local.size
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
        orientation={local.orientation}
        data-size={local.size}
        class={cn(tabsVariants(local).base(), local.class)}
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
    <TabsPrimitive.List data-slot="tabs-list" class={cn(tabsVariants(ctx).list(), local.class)} {...rest}>
      <TabPrev />
      <div class={cn(tabsVariants(ctx).innerList(), ctx.orientation === 'vertical' && '[counter-reset:step]')}>
        {props.children}
      </div>
      <TabNext />
    </TabsPrimitive.List>
  )
}

function TabsTrigger(props: TabsPrimitive.Tab.Props) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'value', 'children'])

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
        tabsVariants(ctx).trigger(),
        ctx.orientation === 'vertical' && '[counter-increment:step] before:content-[counter(step)]',
        local.class,
      )}
      {...rest}
    >
      {ctx.orientation === 'vertical' ? null : local.children}
    </TabsPrimitive.Tab>
  )
}

function TabsContent(props: Pick<TabsPrimitive.Panel.Props, 'value' | 'keepMounted'> & CardProps) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'value'])

  return (
    <TabsPrimitive.Panel
      keepMounted
      data-slot="tabs-content"
      value={ctx.items.hashmap[local.value]}
      class={cn(tabsVariants(ctx).content(), ctx.orientation === 'vertical' && 'shadow-none', local.class)}
      render={(p) => <Card variant="scenery" {...p} />}
      {...rest}
    />
  )
}

export function TabPrev(props: Omit<KeycapProps, 'onPress'> & { onPress?: KeycapProps['onPress'] }) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'disabled', 'onPress'])
  return (
    <Dynamic
      component={ctx.orientation === 'horizontal' ? KeycapLeft : KeycapUp}
      class={cn(tabsVariants(ctx).buttonPrev(), local.class)}
      size={ctx.size}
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
  const [local, rest] = splitProps(props, ['class', 'disabled', 'onPress'])
  return (
    <Dynamic
      component={ctx.orientation === 'horizontal' ? KeycapRight : KeycapDown}
      class={cn(tabsVariants(ctx).buttonNext(), local.class)}
      size={ctx.size}
      disabled={local.disabled || ctx.items.isNextDisabled}
      onPress={(...args) => {
        ctx.setItems('activeTab', (idx) => Math.min(ctx.items.list.length - 1, idx + 1))
        local.onPress?.(...args)
      }}
      {...rest}
    />
  )
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
