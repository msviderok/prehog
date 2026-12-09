import { Button } from '@/components/ui/button'
import { Prose } from '@/components/Prose'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { CardCaption, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DialogClose, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { KeycapTabs as Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/game-ui/KeycapTabs'
import { assets } from '@/routeAssets.gen'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { ExternalLinkIcon } from 'lucide-solid'
import { createMemo, createSignal, For, Show } from 'solid-js'
import type { TourStageAssetName, TourStageProject, TourStageTabItem } from './-tourStages'
import {
  closeStageWithTransition,
  isStageDialogAssetTransitioning,
  TOUR_STAGE_ASSET_TRANSITION_NAME,
} from './-viewTransition'

export function StageDialog(props: {
  stageId: string
  chapterLabel: string
  periodLabel: string
  title: string
  asset: TourStageAssetName
  assetAlt: string
  onClose?: () => void
  items: () => TourStageTabItem[]
}) {
  const { interaction } = useGlobalState()
  const [stacked, setStacked] = createSignal(false)
  const resolvedItems = createMemo(() => props.items())
  const assetSrc = createMemo(() => assets['/_authed/tour/'][props.asset].src)
  const hasMultipleChapters = createMemo(() => resolvedItems().length > 1)

  const handleClose = () => {
    closeStageWithTransition(props.stageId, () => {
      props.onClose?.()
      interaction.finish()
    })
  }

  return (
    <InteractiveNode.Dialog class="gap-5 p-6">
      <Tabs class="min-h-0 flex-1 gap-5">
        <DialogHeader class="shrink-0 flex-wrap gap-4">
          <DialogTitle class="sr-only">{props.title}</DialogTitle>

          <div class="flex flex-wrap items-center gap-3.5">
            <div
              class="flex size-12 shrink-0 items-center justify-center rounded-base border-2 border-border bg-ph-light-beige/75 p-1 shadow-xs"
              style={
                isStageDialogAssetTransitioning(props.stageId)
                  ? { 'view-transition-name': TOUR_STAGE_ASSET_TRANSITION_NAME }
                  : undefined
              }
            >
              <img
                src={assetSrc()}
                alt={props.assetAlt}
                class="size-full object-contain [image-rendering:pixelated]"
              />
            </div>

            <TabsList>
              <For each={resolvedItems()}>{(i) => <TabsTrigger value={i.value}>{i.trigger}</TabsTrigger>}</For>
            </TabsList>
          </div>

          <div class="flex items-center gap-3">
            <Show when={import.meta.env.DEV}>
              <Button variant="outline" size="sm" aria-pressed={stacked()} onClick={() => setStacked(!stacked())}>
                Stacked layout
              </Button>
            </Show>
            <div class="hidden flex-col items-end sm:flex">
              <span class="font-display text-xs font-bold text-muted-foreground">{props.chapterLabel}</span>
              <span class="text-sm font-semibold text-muted-foreground tabular-nums">{props.periodLabel}</span>
            </div>

            <DialogClose
              render={(p) => <KeycapButton.Keycap size="default" hotkey="Escape" onPress={handleClose} {...p} />}
            />
          </div>
        </DialogHeader>

        <For each={resolvedItems()}>
          {(i) => {
            const projects = () => i.projects ?? []
            const hasMultipleProjects = () => projects().length > 1
            return (
              <TabsContent
                value={i.value}
                keepMounted={false}
                variant="scenery"
                surface="notebook"
                class="@container flex min-h-0 flex-1 flex-col gap-0 overflow-hidden rounded-lg border-2 border-border p-0 shadow-xs"
              >
                <div
                  class="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain"
                  classList={{ '@min-3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]': !stacked() }}
                >
                  {/* Left page: Chapter narrative */}
                  <div class="mx-auto flex w-full max-w-[70ch] min-w-0 flex-col gap-4 p-5 @min-3xl:p-8">
                    <CardHeader class="shrink-0 gap-2 p-0">
                      <div class="flex flex-wrap items-center gap-2.5">
                        <Show when={i.role}>
                          <CardCaption class="text-lg font-extrabold text-muted-foreground">{i.role}</CardCaption>
                        </Show>
                        <span class="rounded-sm border border-border/35 bg-ph-light-beige/70 px-2 py-0.5 text-xs font-semibold text-foreground/80 tabular-nums">
                          {i.period ?? props.periodLabel}
                        </span>
                      </div>
                      <Show when={i.title}>
                        <CardTitle class="font-display text-3xl leading-[1.15] font-extrabold tracking-tight text-foreground">
                          {i.title}
                        </CardTitle>
                      </Show>
                    </CardHeader>

                    <CardContent class="flex min-h-0 flex-1 flex-col p-0">
                      <Prose class="max-w-[60ch] pr-3">{i.description}</Prose>
                    </CardContent>
                  </div>

                  {/* Right page: Pinned project dossier */}
                  <div
                    class="flex min-w-0 flex-col border-border/25 bg-ph-light-beige/25 p-5"
                    classList={{
                      'border-t': stacked(),
                      '@max-3xl:border-t @min-3xl:border-l': !stacked(),
                      '@min-3xl:px-8': stacked(),
                    }}
                  >
                    <Show
                      when={projects().length > 0}
                      fallback={
                        <div class="flex flex-1 flex-col items-start justify-center gap-2 rounded-base border-2 border-dashed border-border/30 bg-card/70 p-6">
                          <span class="font-display text-lg font-bold text-foreground">Field notes in progress</span>
                          <p class="max-w-[38ch] text-sm leading-relaxed text-muted-foreground">
                            Selected projects and artifacts from this chapter will be pinned here.
                          </p>
                        </div>
                      }
                    >
                      <Show
                        when={hasMultipleProjects()}
                        fallback={
                          <div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-base border-2 border-border bg-card shadow-sm">
                            <ProjectDossierCard project={projects()[0]!} index={0} total={1} />
                          </div>
                        }
                      >
                        <Tabs orientation="vertical" size="sm" defaultValue={0} class="min-h-0 flex-1">
                          <TabsList>
                            <For each={projects()}>
                              {(_, idx) => <TabsTrigger value={idx()} aria-label={`Project ${idx() + 1}`} />}
                            </For>
                          </TabsList>

                          <For each={projects()}>
                            {(project, idx) => (
                              <TabsContent value={idx()} variant="scenery" surface="paper" class="min-h-0 flex-1 p-0">
                                <ProjectDossierCard project={project} index={idx()} total={projects().length} />
                              </TabsContent>
                            )}
                          </For>
                        </Tabs>
                      </Show>
                    </Show>
                  </div>
                </div>

                {/* Subtle journal footer bar */}
                <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t-2 border-border/15 bg-ph-light-beige/40 px-5 py-2.5 text-xs text-muted-foreground">
                  <span class="font-medium text-foreground/80">
                    {props.chapterLabel} — {props.title}
                  </span>

                  <div class="flex flex-wrap items-center gap-3">
                    <Show when={props.stageId === 'stage1'}>
                      <span>Stage 2 → 2019</span>
                    </Show>
                    <Show when={hasMultipleChapters()}>
                      <span>
                        <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">
                          A
                        </kbd>{' '}
                        <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">
                          D
                        </kbd>{' '}
                        switch role
                      </span>
                    </Show>
                    <Show when={hasMultipleProjects()}>
                      <span>
                        <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">
                          W
                        </kbd>{' '}
                        <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">
                          S
                        </kbd>{' '}
                        switch project
                      </span>
                    </Show>
                    <span>
                      <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">
                        Esc
                      </kbd>{' '}
                      close
                    </span>
                  </div>
                </div>
              </TabsContent>
            )
          }}
        </For>
      </Tabs>
    </InteractiveNode.Dialog>
  )
}

function ProjectDossierCard(props: { project: TourStageProject; index: number; total: number }) {
  return (
    <div class="flex min-h-0 flex-1 flex-col p-5">
      <CardHeader class="shrink-0 gap-1.5 p-0">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-muted-foreground">
            {props.total > 1 ? `Project ${props.index + 1} of ${props.total}` : 'Featured project'}
          </span>
          <Show
            when={props.project.link}
            fallback={
              <Show when={props.project.badge}>
                {(badge) => (
                  <span class="inline-flex items-center rounded-sm border border-ph-pure-black/20 bg-ph-pure-black/5 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    {badge()}
                  </span>
                )}
              </Show>
            }
          >
            {(link) => (
              <a
                href={link().href}
                target={link().href === '#' ? undefined : '_blank'}
                rel="noreferrer"
                aria-disabled={link().href === '#' ? true : undefined}
                onClick={(event) => {
                  if (link().href === '#') event.preventDefault()
                }}
                class="inline-flex items-center gap-1.5 rounded-sm border border-ph-cornflower-blue/40 bg-ph-light-cornflower-blue/25 px-2.5 py-0.5 text-sm font-semibold text-ph-dark-cornflower-blue transition-colors duration-150 ease-out hover:border-ph-dark-cornflower-blue hover:bg-ph-light-cornflower-blue/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {link().children}
                <Show
                  when={link().href !== '#'}
                  fallback={import.meta.env.DEV && <span class="text-xs">URL TODO</span>}
                >
                  <ExternalLinkIcon class="size-3.5" />
                </Show>
              </a>
            )}
          </Show>
        </div>

        <CardTitle class="font-display text-2xl leading-tight font-extrabold text-muted-foreground">
          {props.project.title}
        </CardTitle>
        <Show when={props.project.period}>
          <span class="text-xs font-semibold text-muted-foreground">{props.project.period}</span>
        </Show>
        <Show when={props.project.linkDisplay}>
          <span class="text-sm font-semibold break-all text-ph-dark-cornflower-blue underline">
            {props.project.linkDisplay}
          </span>
        </Show>
        <Show when={props.project.stack?.length}>
          <ul class="mt-1 flex flex-wrap gap-1.5">
            <For each={props.project.stack}>
              {(tech) => <li class="rounded-sm border border-border/35 px-2 py-0.5 text-xs font-semibold">{tech}</li>}
            </For>
          </ul>
        </Show>
        <Show when={props.project.metrics?.length}>
          <dl class="mt-2 flex flex-wrap gap-x-5 gap-y-3">
            <For each={props.project.metrics}>
              {(metric) => (
                <div class="flex min-w-0 flex-col gap-1">
                  <dt class="order-last text-xs text-muted-foreground">{metric.label}</dt>
                  <dd class="font-display text-xl leading-tight font-bold tabular-nums">{metric.value}</dd>
                </div>
              )}
            </For>
          </dl>
        </Show>
      </CardHeader>

      <Separator variant="thick" class="my-3 shrink-0" />

      <CardContent class="flex min-h-0 flex-1 flex-col p-0">
        <Prose class="pr-2">{props.project.content}</Prose>
      </CardContent>
    </div>
  )
}
