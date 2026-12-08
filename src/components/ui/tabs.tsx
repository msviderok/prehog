import { defaultProps } from '@/lib/utils'
import { Tabs as TabsPrimitive } from '@msviderok/base-ui-solid/tabs'
import { cn } from 'cn'
import { MoveDownIcon, MoveLeftIcon, MoveRightIcon, MoveUpIcon } from 'lucide-solid'
import { onCleanup, onMount, Show, splitProps, type JSX } from 'solid-js'
import { createStore, produce } from 'solid-js/store'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { Button, type ButtonProps } from './button'
import { Card, type CardProps } from './card'
import { TabsContext, useTabsContext, type TabNavRenderProps } from './tabs.context'

const tabsVariants = tv({
  slots: {
    base: 'flex size-full',
    list: 'inline-flex items-center justify-center',
    innerList: 'flex',
    trigger:
      "relative inline-flex cursor-pointer items-center justify-center whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:pointer-events-none aria-disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
    content: 'tabs-content flex-1 outline-none',
    buttonPrev: 'border-border [--s:0]',
    buttonNext: 'border-border [--s:0]',
  },
  variants: {
    variant: {
      keycap: {
        list: 'size-min',
        trigger:
          'font-display rounded-base bg-notebook-bg text-ph-pure-black has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 data-[selected=]:border-ph-pure-black data-[selected=]:bg-ph-mustard-yellow!',
        content: 'text-foreground',
      },
      line: {
        base: 'flex-col gap-2',
        list: 'w-full justify-start border-b border-border px-2',
        innerList: 'flex w-full flex-row gap-1',
        trigger:
          'rounded-t-sm border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground data-[selected=]:border-accent data-[selected=]:text-foreground',
        content: 'p-2 text-sm text-foreground',
      },
    },
    size: {
      default: {},
      sm: {},
    },
    orientation: {
      horizontal: {},
      vertical: {},
    },
  },
  compoundVariants: [
    {
      variant: 'keycap',
      size: 'default',
      class: {
        list: 'gap-2.5 p-0',
        innerList: 'gap-2.5',
        trigger:
          'h-12 gap-2 border-2 border-ph-pure-black px-5 text-lg font-bold shadow-2xs transition-[transform,background-color] duration-150 ease-out hover:bg-ph-light-beige active:translate-y-0.5 data-[selected=]:shadow-xs',
        content: 'h-auto w-full max-w-[unset]',
        buttonPrev: 'border-2',
        buttonNext: 'border-2',
      },
    },
    {
      variant: 'keycap',
      size: 'sm',
      class: {
        list: 'gap-2 p-2',
        innerList: 'gap-1.5',
        trigger:
          'h-10 gap-1.5 border-2 border-ph-pure-black px-3 text-base font-bold transition-[transform,background-color] duration-150 ease-out hover:bg-ph-light-beige active:translate-y-0.5',
        buttonPrev: 'size-10 border-2',
        buttonNext: 'size-10 border-2',
      },
    },
    {
      variant: 'keycap',
      orientation: 'horizontal',
      class: {
        base: 'flex-col gap-5',
        list: 'grid h-auto w-min grid-cols-[auto_1fr_auto] grid-rows-1',
        innerList: 'flex flex-row',
        trigger: 'flex-1',
      },
    },
    {
      variant: 'keycap',
      orientation: 'vertical',
      class: {
        base: 'flex-row gap-0 overflow-hidden rounded-base border-2 border-border bg-card shadow-sm',
        list: 'grid h-full shrink-0 grid-rows-[auto_1fr_auto] border-r-2 border-border bg-ph-light-beige/60',
        innerList: 'flex w-min flex-col justify-center gap-0',
        trigger: 'w-10 flex-none not-first:rounded-t-none not-last:rounded-b-none not-last:border-b-0',
        content: 'rounded-none border-0 shadow-none',
      },
    },
  ],
  defaultVariants: {
    variant: 'keycap',
    orientation: 'horizontal',
    size: 'default',
  },
})

export type TabsVariants = VariantProps<typeof tabsVariants>

export type TabsProps = TabsPrimitive.Root.Props &
  TabsVariants & {
    renderPrev?: (props: TabNavRenderProps) => JSX.Element
    renderNext?: (props: TabNavRenderProps) => JSX.Element
  }

function Tabs(componentProps: TabsProps) {
  const props = defaultProps(componentProps, tabsVariants.defaultVariants)
  const [local, rest] = splitProps(props, [
    'class',
    'orientation',
    'value',
    'onValueChange',
    'size',
    'variant',
    'renderPrev',
    'renderNext',
  ])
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

  const isKeycap = () => (local.variant ?? 'keycap') === 'keycap'

  return (
    <TabsContext.Provider
      value={{
        get variant() {
          return local.variant
        },
        get size() {
          return local.size
        },
        get orientation() {
          return local.orientation
        },
        get renderPrev() {
          return local.renderPrev
        },
        get renderNext() {
          return local.renderNext
        },
        items,
        setItems,
      }}
    >
      <TabsPrimitive.Root
        data-slot="tabs"
        data-variant={local.variant}
        orientation={local.orientation}
        data-size={local.size}
        class={cn(tabsVariants(local).base(), local.class)}
        value={isKeycap() ? items.activeTab : local.value}
        onValueChange={(v, details) => {
          if (isKeycap()) {
            setItems('activeTab', v as number)
          }
          local.onValueChange?.(v, details)
        }}
        {...rest}
      />
    </TabsContext.Provider>
  )
}

function TabsList(props: TabsPrimitive.List.Props) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'children'])
  const isKeycap = () => (ctx.variant ?? 'keycap') === 'keycap'
  return (
    <TabsPrimitive.List data-slot="tabs-list" class={cn(tabsVariants(ctx).list(), local.class)} {...rest}>
      <Show when={isKeycap()}>
        <TabPrev />
      </Show>
      <div class={cn(tabsVariants(ctx).innerList(), isKeycap() && ctx.orientation === 'vertical' && '[counter-reset:step]')}>
        {local.children}
      </div>
      <Show when={isKeycap()}>
        <TabNext />
      </Show>
    </TabsPrimitive.List>
  )
}

function TabsTrigger(props: TabsPrimitive.Tab.Props) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'value', 'children'])
  const isKeycap = () => (ctx.variant ?? 'keycap') === 'keycap'

  onMount(() => {
    if (isKeycap()) ctx.setItems('hashmap', local.value, ctx.items.list.length)
  })
  onCleanup(() => {
    if (isKeycap()) {
      ctx.setItems(
        'hashmap',
        produce((draft) => delete draft[local.value]),
      )
    }
  })

  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      value={isKeycap() ? ctx.items.hashmap[local.value] : local.value}
      class={cn(
        tabsVariants(ctx).trigger(),
        isKeycap() && ctx.orientation === 'vertical' && '[counter-increment:step] before:content-[counter(step)]',
        local.class,
      )}
      {...rest}
    >
      {isKeycap() && ctx.orientation === 'vertical' ? null : local.children}
    </TabsPrimitive.Tab>
  )
}

function TabsContent(props: Pick<TabsPrimitive.Panel.Props, 'value' | 'keepMounted'> & CardProps) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'value', 'surface', 'variant', 'keepMounted'])
  const isKeycap = () => (ctx.variant ?? 'keycap') === 'keycap'

  return (
    <Show
      when={isKeycap()}
      fallback={
        <TabsPrimitive.Panel
          keepMounted={local.keepMounted}
          data-slot="tabs-content"
          value={local.value}
          class={cn(tabsVariants(ctx).content(), local.class)}
          {...rest}
        />
      }
    >
      <TabsPrimitive.Panel
        keepMounted={local.keepMounted ?? true}
        data-slot="tabs-content"
        value={ctx.items.hashmap[local.value]}
        class={cn(tabsVariants(ctx).content(), ctx.orientation === 'vertical' && 'shadow-none', local.class)}
        render={(p) => <Card variant={local.variant ?? 'scenery'} surface={local.surface ?? 'paper'} {...p} />}
        {...rest}
      />
    </Show>
  )
}

export type TabNavButtonProps = Omit<ButtonProps, 'size' | 'variant'>

export function TabPrev(props: TabNavButtonProps) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'disabled', 'onClick'])
  const isDisabled = () => Boolean(local.disabled) || ctx.items.isPrevDisabled
  const navClass = () => cn(tabsVariants(ctx).buttonPrev(), local.class)
  const stepPrev = () => ctx.setItems('activeTab', (idx) => Math.max(0, idx - 1))

  return (
    <Show
      when={ctx.renderPrev}
      fallback={
        <Button
          variant="keycap"
          size={ctx.size === 'sm' ? 'keycap-sm' : 'keycap'}
          aria-label="Previous tab"
          class={navClass()}
          disabled={isDisabled()}
          onClick={(e) => {
            stepPrev()
            if (typeof local.onClick === 'function') local.onClick(e)
          }}
          {...rest}
        >
          <Show when={ctx.orientation === 'horizontal'} fallback={<MoveUpIcon />}>
            <MoveLeftIcon />
          </Show>
        </Button>
      }
    >
      {(render) =>
        render()({
          orientation: ctx.orientation,
          size: ctx.size,
          class: navClass(),
          get disabled() {
            return isDisabled()
          },
          onStep: stepPrev,
        })
      }
    </Show>
  )
}

export function TabNext(props: TabNavButtonProps) {
  const ctx = useTabsContext()
  const [local, rest] = splitProps(props, ['class', 'disabled', 'onClick'])
  const isDisabled = () => Boolean(local.disabled) || ctx.items.isNextDisabled
  const navClass = () => cn(tabsVariants(ctx).buttonNext(), local.class)
  const stepNext = () => ctx.setItems('activeTab', (idx) => Math.min(ctx.items.list.length - 1, idx + 1))

  return (
    <Show
      when={ctx.renderNext}
      fallback={
        <Button
          variant="keycap"
          size={ctx.size === 'sm' ? 'keycap-sm' : 'keycap'}
          aria-label="Next tab"
          class={navClass()}
          disabled={isDisabled()}
          onClick={(e) => {
            stepNext()
            if (typeof local.onClick === 'function') local.onClick(e)
          }}
          {...rest}
        >
          <Show when={ctx.orientation === 'horizontal'} fallback={<MoveDownIcon />}>
            <MoveRightIcon />
          </Show>
        </Button>
      }
    >
      {(render) =>
        render()({
          orientation: ctx.orientation,
          size: ctx.size,
          class: navClass(),
          get disabled() {
            return isDisabled()
          },
          onStep: stepNext,
        })
      }
    </Show>
  )
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
