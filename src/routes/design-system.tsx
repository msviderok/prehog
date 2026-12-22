import { boot } from '@/lib/boot'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardCaption,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  type SurfaceType,
} from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipArrow, TooltipPopup, TooltipPortal, TooltipPositioner, TooltipTrigger } from '@/components/ui/tooltip'
import { createFileRoute, redirect } from '@tanstack/solid-router'
import { AlertTriangleIcon, BellIcon, CheckIcon, InfoIcon, LayersIcon, SparklesIcon, Trash2Icon } from 'lucide-solid'
import { createSignal, For, Show, onMount } from 'solid-js'

export const Route = createFileRoute('/design-system')({
  staticData: { scene: null },
  beforeLoad() {
    if (!import.meta.env.DEV) {
      throw redirect({ to: '/' })
    }
  },
  component: DesignSystemGalleryPage,
})

const SURFACES: { id: SurfaceType; label: string; summary: string }[] = [
  { id: 'hud', label: 'HUD', summary: 'Dark charcoal chrome, Space Grotesk UI, crisp 1px borders' },
  { id: 'paper', label: 'Paper', summary: 'Warm paper ground, ink text, 2px borders, hard-offset shadows' },
  { id: 'notebook', label: 'Notebook', summary: 'Warm ruled notebook grid for reading dialogs and dossiers' },
  { id: 'scenery', label: 'Scenery', summary: 'Hand-inked storybook placards, mustard ribbon, Grandstander titles' },
]

function DesignSystemGalleryPage() {
  onMount(boot.finish)
  const [activeSurface, setActiveSurface] = createSignal<'all' | SurfaceType>('all')
  const [hudTab, setHudTab] = createSignal('tokens')
  const [togglePressed, setTogglePressed] = createSignal(true)

  const visibleSurfaces = () =>
    activeSurface() === 'all' ? SURFACES : SURFACES.filter((surface) => surface.id === activeSurface())

  return (
    <Show when={import.meta.env.DEV}>
      <div
        data-surface="hud"
        class="h-dvh w-full overflow-y-auto bg-background font-sans text-foreground"
      >
        <div class="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10">
          {/* Header */}
          <header class="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
            <div class="flex flex-col gap-2">
              <h1 class="font-display text-3xl font-extrabold tracking-tight text-foreground">
                Prehog Design System Gallery
              </h1>
              <p class="max-w-2xl text-sm text-muted-foreground">
                Tab through the controls to check keyboard focus on each surface.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter surfaces">
              <Button
                size="sm"
                variant={activeSurface() === 'all' ? 'default' : 'outline'}
                aria-pressed={activeSurface() === 'all'}
                onClick={() => setActiveSurface('all')}
              >
                All surfaces
              </Button>
              <For each={SURFACES}>
                {(surface) => (
                  <Button
                    size="sm"
                    variant={activeSurface() === surface.id ? 'default' : 'outline'}
                    aria-pressed={activeSurface() === surface.id}
                    onClick={() => setActiveSurface(surface.id)}
                  >
                    {surface.label}
                  </Button>
                )}
              </For>
            </div>
          </header>

          {/* 1. Surface Matrix & Nested Reset Contract */}
          <section class="flex flex-col gap-4">
            <div class="flex flex-col gap-1">
              <h2 class="font-display text-2xl font-extrabold">Surfaces</h2>
              <p class="text-sm text-muted-foreground">
                Every container declares an explicit <code class="font-mono text-xs">data-surface</code>. Nesting{' '}
                <code class="font-mono text-xs">data-surface=&quot;hud&quot;</code> inside Paper must restore full dark HUD
                tokens without inheriting Paper foreground, border, or ring values.
              </p>
            </div>

            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <For each={visibleSurfaces()}>
                {(surface) => (
                  <Card surface={surface.id} class="p-4">
                    <CardHeader class="px-0 pt-0">
                      <div class="flex items-center justify-between gap-2">
                        <CardTitle class="font-display text-lg font-extrabold">{surface.label}</CardTitle>
                        <Badge variant="outline">{`data-surface="${surface.id}"`}</Badge>
                      </div>
                      <CardDescription>{surface.summary}</CardDescription>
                    </CardHeader>
                    <CardContent class="flex flex-col gap-3 pt-3">
                      <div class="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="default">
                          Primary
                        </Button>
                        <Button size="sm" variant="outline">
                          Outline
                        </Button>
                        <Button size="sm" variant="ghost">
                          Ghost
                        </Button>
                        <Button size="sm" variant="destructive">
                          Destructive
                        </Button>
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        <Badge variant="default">Primary</Badge>
                        <Badge variant="secondary">Secondary</Badge>
                        <Badge variant="destructive">Destructive</Badge>
                        <Show when={surface.id === 'hud'}>
                          <Badge variant="warning">Warning</Badge>
                          <Badge variant="info">Info</Badge>
                        </Show>
                      </div>
                      <Input aria-label={`Input on ${surface.label}`} placeholder="Type here" />
                    </CardContent>
                  </Card>
                )}
              </For>
            </div>

            {/* Nested surface inheritance verification */}
            <Card surface="paper" class="p-5">
              <CardHeader class="px-0 pt-0">
                <CardTitle class="font-display text-xl font-extrabold">
                  Nested Surface Reset Check (HUD inside Paper)
                </CardTitle>
                <CardDescription>
                  Outer container is <code class="font-mono text-xs">data-surface=&quot;paper&quot;</code>. The nested card
                  and dropdown below explicitly declare <code class="font-mono text-xs">data-surface=&quot;hud&quot;</code>.
                </CardDescription>
              </CardHeader>
              <CardContent class="grid grid-cols-1 gap-4 pt-4 md:grid-cols-2">
                <Card surface="hud" class="p-4">
                  <CardHeader class="px-0 pt-0">
                    <div class="flex items-center justify-between gap-2">
                      <CardTitle>Nested HUD Panel</CardTitle>
                    </div>
                    <CardDescription>
                      Should render dark charcoal ground, crisp near-white text, and muted HUD copy.
                    </CardDescription>
                  </CardHeader>
                  <CardContent class="flex flex-wrap items-center gap-2 pt-3">
                    <Button size="sm">HUD Primary</Button>
                    <Button size="sm" variant="outline">
                      HUD Outline
                    </Button>
                    <Button size="sm" variant="destructive">
                      HUD Delete
                    </Button>
                  </CardContent>
                </Card>

                <div class="flex flex-col justify-between gap-3 rounded-base border-2 border-border bg-card p-4">
                  <div class="flex flex-col gap-1">
                    <span class="font-display text-base font-bold">Scoped Overlays from Paper</span>
                    <p class="text-sm text-muted-foreground">
                      Triggering a HUD DropdownMenu or HUD Dialog from inside Paper keeps HUD tokens intact.
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger size="sm" variant="outline">
                        Open HUD Menu
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>HUD Menu Scope</DropdownMenuLabel>
                          <DropdownMenuItem>
                            <CheckIcon />
                            Inspect token reset
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <LayersIcon />
                            Compare surface layers
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem variant="destructive">
                            <Trash2Icon />
                            Destructive action
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Dialog>
                      <DialogTrigger render={(p) => <Button size="sm" variant="outline" {...p} />}>
                        Open HUD Dialog
                      </DialogTrigger>
                      <DialogOverlay />
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>HUD Dialog from Paper</DialogTitle>
                        </DialogHeader>
                        <DialogDescription>
                          This dialog declares <code class="font-mono text-xs">data-surface=&quot;hud&quot;</code> and renders
                          with dark charcoal chrome even when opened from a Paper container.
                        </DialogDescription>
                        <DialogFooter showCloseButton>
                          <DialogClose render={(p) => <Button variant="destructive" {...p} />}>Confirm</DialogClose>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          <Separator />

          {/* 2. Typography */}
          <section class="flex flex-col gap-4">
            <h2 class="font-display text-2xl font-extrabold">Typography</h2>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card surface="hud" class="p-5">
                <CardHeader class="px-0 pt-0">
                  <CardTitle>HUD &amp; Body (`--font-sans` = Space Grotesk)</CardTitle>
                  <CardDescription>Default body font for UI chrome, forms, chat, and readable prose.</CardDescription>
                </CardHeader>
                <CardContent class="flex flex-col gap-3 pt-3">
                  <p class="font-sans text-sm text-foreground">
                    Space Grotesk (14px): Quick brown hedgehogs sprint across charcoal HUD panels with crisp tabular
                    readouts <span class="font-mono text-xs text-muted-foreground tabular-nums">12:45:08</span>.
                  </p>
                  <p class="font-display text-2xl font-extrabold text-foreground">
                    Grandstander (`--font-display`): Playful headings &amp; world placards
                  </p>
                  <p class="font-mono text-xs text-muted-foreground">
                    ui-monospace (`--font-mono`): --destructive: oklch(0.57 0.215 25.38) // 4.98:1 vs white
                  </p>
                </CardContent>
              </Card>

              <Card surface="notebook" class="p-5">
                <CardHeader class="px-0 pt-0">
                  <CardTitle class="font-display text-xl font-extrabold">Paper Prose (`.typeset.typeset-notes`)</CardTitle>
                  <CardDescription>Reading dialogs combine Grandstander headings with Space Grotesk copy.</CardDescription>
                </CardHeader>
                <CardContent class="pt-3">
                  <div id="typography-sample" class="typeset typeset-notes">
                    <h3>Field Notes</h3>
                    <p>
                      Body paragraphs inherit <code class="font-mono">--font-sans</code> (Space Grotesk) at a
                      comfortable reading measure with <a href="#typography-sample">underlined links</a> and{' '}
                      <kbd>Esc</kbd> key hints.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>

          <Separator />

          {/* 3. Interactive Primitives */}
          <section class="flex flex-col gap-4">
            <h2 class="font-display text-2xl font-extrabold">Interactive states</h2>

            <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Buttons & Toggles */}
              <Card surface="hud" class="p-5">
                <CardHeader class="px-0 pt-0">
                  <CardTitle>Buttons &amp; Toggle</CardTitle>
                  <CardDescription>Press to verify tactile scale feedback; Tab to verify focus-visible ring.</CardDescription>
                </CardHeader>
                <CardContent class="flex flex-col gap-4 pt-3">
                  <div class="flex flex-wrap items-center gap-2">
                    <Button variant="default">Default</Button>
                    <Button variant="outline">Outline</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="plain">Plain</Button>
                    <Button variant="destructive">Destructive</Button>
                    <Button variant="default" disabled>
                      Disabled
                    </Button>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <Button size="xs">XS</Button>
                    <Button size="sm">SM</Button>
                    <Button size="default">Default</Button>
                    <Button size="lg">LG</Button>
                    <Button size="icon" aria-label="Notifications">
                      <BellIcon />
                    </Button>
                    <Toggle pressed={togglePressed()} onPressedChange={setTogglePressed}>
                      <SparklesIcon />
                      {togglePressed() ? 'Active' : 'Inactive'}
                    </Toggle>
                  </div>
                  <div class="flex flex-wrap items-center gap-3">
                    <Button variant="keycap" size="keycap">
                      E
                    </Button>
                    <Button variant="keycap" size="keycap-sm">
                      Esc
                    </Button>
                    <Button variant="keycap" size="keycap-sm" disabled>
                      Off
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Inputs & Alerts */}
              <Card surface="hud" class="p-5">
                <CardHeader class="px-0 pt-0">
                  <CardTitle>Inputs, Validation &amp; Alerts</CardTitle>
                  <CardDescription>Default, invalid, and disabled states plus semantic callouts.</CardDescription>
                </CardHeader>
                <CardContent class="flex flex-col gap-3 pt-3">
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input aria-label="Default input" placeholder="Default input" />
                    <Input aria-label="Invalid input" aria-invalid="true" value="Invalid field value" />
                  </div>
                  <Textarea aria-label="Example textarea" placeholder="Type here" />
                  <Alert variant="info">
                    <InfoIcon />
                    <AlertTitle>Surface contract active</AlertTitle>
                    <AlertDescription>Semantic tokens adapt automatically across HUD, Paper, and Scenery.</AlertDescription>
                  </Alert>
                  <Alert variant="warning">
                    <AlertTriangleIcon />
                    <AlertTitle>Reduced motion respected</AlertTitle>
                    <AlertDescription>Spatial transforms and decorative animations disable cleanly.</AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </div>

            {/* Tabs */}
            <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card surface="hud" class="p-5">
                <CardHeader class="px-0 pt-0">
                  <CardTitle>HUD Line Tabs (`variant=&quot;line&quot;`)</CardTitle>
                  <CardDescription>Used in compact panels such as Chats.</CardDescription>
                </CardHeader>
                <CardContent class="pt-3">
                  <Tabs variant="line" value={hudTab()} onValueChange={(v) => setHudTab(String(v))}>
                    <TabsList>
                      <TabsTrigger value="tokens">Tokens</TabsTrigger>
                      <TabsTrigger value="states">States</TabsTrigger>
                      <TabsTrigger value="skeleton">Loading</TabsTrigger>
                    </TabsList>
                    <TabsContent value="tokens">
                      Active tab uses <code class="font-mono text-xs">--accent</code> underline on HUD charcoal.
                    </TabsContent>
                    <TabsContent value="states">
                      Focus ring uses <code class="font-mono text-xs">2px --ring</code> with 2px offset.
                    </TabsContent>
                    <TabsContent value="skeleton">
                      <div class="flex items-center gap-3">
                        <Skeleton class="size-8 rounded-full" />
                        <div class="flex flex-1 flex-col gap-1.5">
                          <Skeleton class="h-3 w-32" />
                          <Skeleton class="h-3 w-48" />
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>

              <Card surface="paper" class="p-5">
                <CardHeader class="px-0 pt-0">
                  <CardTitle class="font-display text-xl font-extrabold">Pure Keycap Tabs (`variant=&quot;keycap&quot;`)</CardTitle>
                  <CardDescription>
                    Pure <code class="font-mono text-xs">ui/tabs</code> primitive with zero hotkey/audio coupling.
                  </CardDescription>
                </CardHeader>
                <CardContent class="pt-3">
                  <Tabs variant="keycap" size="sm" defaultValue={0}>
                    <TabsList>
                      <TabsTrigger value="chapter-1">Chapter 1</TabsTrigger>
                      <TabsTrigger value="chapter-2">Chapter 2</TabsTrigger>
                      <TabsTrigger value="chapter-3">Chapter 3</TabsTrigger>
                    </TabsList>
                    <TabsContent value="chapter-1" variant="scenery" surface="notebook" class="p-4">
                      <CardCaption>01 · Foundations</CardCaption>
                      <p class="text-sm text-foreground">Pure keycap tabs navigate cleanly via click or arrow keys.</p>
                    </TabsContent>
                    <TabsContent value="chapter-2" variant="scenery" surface="notebook" class="p-4">
                      <CardCaption>02 · Layer Boundary</CardCaption>
                      <p class="text-sm text-foreground">
                        Game-coupled hotkeys and audio live in <code class="font-mono text-xs">game-ui/KeycapTabs</code>.
                      </p>
                    </TabsContent>
                    <TabsContent value="chapter-3" variant="scenery" surface="notebook" class="p-4">
                      <CardCaption>03 · Scenery Placards</CardCaption>
                      <p class="text-sm text-foreground">Consistent 2px borders and hard-offset shadows on Paper.</p>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          </section>

          <Separator />

          {/* 4. Overlays & Scenery Placards */}
          <section class="flex flex-col gap-4 pb-8">
            <h2 class="font-display text-2xl font-extrabold">Overlays</h2>
            <Card surface="hud" class="p-5">
              <CardContent class="flex flex-wrap items-center gap-3 p-0">
                <Popover>
                  <PopoverTrigger render={(p) => <Button variant="outline" {...p} />}>
                    HUD Popover
                  </PopoverTrigger>
                  <PopoverContent variant="default">
                    <PopoverArrow variant="default" />
                    <PopoverHeader>
                      <PopoverTitle class="text-base">HUD Popover</PopoverTitle>
                    </PopoverHeader>
                    <PopoverDescription class="text-sm">
                      Standard dark charcoal popover scoped to <code class="font-mono text-xs">data-surface=&quot;hud&quot;</code>.
                    </PopoverDescription>
                  </PopoverContent>
                </Popover>

                <Popover>
                  <PopoverTrigger render={(p) => <Button variant="keycap" size="keycap-sm" {...p} />}>
                    Scenery Popover
                  </PopoverTrigger>
                  <PopoverContent variant="scenery">
                    <PopoverArrow variant="scenery" />
                    <PopoverHeader>
                      <PopoverTitle>World Placard</PopoverTitle>
                    </PopoverHeader>
                    <PopoverDescription>
                      Hand-inked storybook card with mustard title ribbon, 3px ink border, and Space Grotesk body copy.
                    </PopoverDescription>
                    <PopoverFooter>
                      <span class="font-display text-sm font-bold">Press E to interact</span>
                    </PopoverFooter>
                  </PopoverContent>
                </Popover>

                <Dialog variant="scenery" surface="paper" disableDismiss={false}>
                  <DialogTrigger render={(p) => <Button variant="outline" {...p} />}>
                    Paper Scenery Dialog
                  </DialogTrigger>
                  <DialogOverlay />
                  <DialogContent class="h-auto max-w-xl">
                    <DialogHeader>
                      <DialogTitle class="font-display text-2xl font-extrabold">Paper Reading Dialog</DialogTitle>
                    </DialogHeader>
                    <DialogDescription>
                      Scenery dialogs default to <code class="font-mono text-xs">data-surface=&quot;paper&quot;</code> with warm
                      notebook ground and high-contrast ink.
                    </DialogDescription>
                    <DialogFooter showCloseButton />
                  </DialogContent>
                </Dialog>

                <Tooltip>
                  <TooltipTrigger render={(p) => <Button variant="ghost" {...p} />}>
                    Hover / Focus Tooltip
                  </TooltipTrigger>
                  <TooltipPortal>
                    <TooltipPositioner>
                      <TooltipPopup>
                        <TooltipArrow />
                        Hand-inked tooltip bubble
                      </TooltipPopup>
                    </TooltipPositioner>
                  </TooltipPortal>
                </Tooltip>
              </CardContent>
              <CardFooter class="mt-4 px-0 pt-3 text-xs text-muted-foreground">
                Tip: Enable &quot;Reduce motion&quot; in OS/DevTools to verify zero movement on dialog/popover/button states.
              </CardFooter>
            </Card>
          </section>
        </div>
      </div>
    </Show>
  )
}
