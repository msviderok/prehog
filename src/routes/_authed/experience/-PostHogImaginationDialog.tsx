import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DialogClose, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { assets } from '@/routeAssets.gen'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, RotateCcwIcon, SparklesIcon } from 'lucide-solid'
import { createMemo, createSignal, For, Show } from 'solid-js'
import {
  getImaginationRunSummary,
  IMAGINATION_TIMELINE,
  type ImaginationBeatId,
  type ImaginationChoice,
} from './-imaginationTimeline'
import type { ExperienceStageAssetName } from './-experienceStages'
import { closeStageWithTransition, isStageAssetTransitioning, STAGE_ASSET_TRANSITION_NAME } from './-viewTransition'

export function PostHogImaginationDialog(props: {
  stageId: string
  asset: ExperienceStageAssetName
  assetAlt: string
  onClose?: () => void
}) {
  const { interaction } = useGlobalState()
  const [activeIndex, setActiveIndex] = createSignal(0)
  const [picks, setPicks] = createSignal<Partial<Record<ImaginationBeatId, ImaginationChoice>>>({})
  let beatHeadingRef: HTMLHeadingElement | undefined

  const assetSrc = createMemo(() => assets['/_authed/experience/'][props.asset].src)

  const currentBeat = createMemo(() => IMAGINATION_TIMELINE[activeIndex()]!)
  const currentPick = createMemo(() => picks()[currentBeat().id])
  const completedCount = createMemo(() => Object.keys(picks()).length)
  const allCompleted = createMemo(() => completedCount() === IMAGINATION_TIMELINE.length)
  const isLastBeat = createMemo(() => activeIndex() === IMAGINATION_TIMELINE.length - 1)
  const runSummary = createMemo(() => getImaginationRunSummary(picks()))

  const selectChoice = (choice: ImaginationChoice) => {
    const beatId = currentBeat().id
    setPicks((prev) => ({ ...prev, [beatId]: choice }))
  }

  const focusBeatHeading = () => {
    queueMicrotask(() => beatHeadingRef?.focus())
  }

  const goToBeat = (index: number, shouldFocusHeading = false) => {
    const clamped = Math.max(0, Math.min(IMAGINATION_TIMELINE.length - 1, index))
    if (clamped !== activeIndex()) {
      setActiveIndex(clamped)
      if (shouldFocusHeading) focusBeatHeading()
    }
  }

  const goPrev = () => goToBeat(activeIndex() - 1)
  const goNext = () => goToBeat(activeIndex() + 1, true)

  const handleReplay = () => {
    setPicks({})
    setActiveIndex(0)
    focusBeatHeading()
  }

  const handleClose = () => {
    closeStageWithTransition(props.stageId, () => {
      props.onClose?.()
      interaction.finish()
    })
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goPrev()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      goNext()
    } else if (event.key === '1') {
      event.preventDefault()
      selectChoice(currentBeat().choices[0])
    } else if (event.key === '2') {
      event.preventDefault()
      selectChoice(currentBeat().choices[1])
    }
  }

  return (
    <InteractiveNode.Dialog class="gap-5 p-6">
      <div class="flex min-h-0 flex-1 flex-col gap-5" onKeyDown={handleKeyDown}>
        <DialogHeader class="shrink-0 flex-wrap gap-4">
          <div class="flex items-center gap-3.5">
            <div
              class="flex size-12 shrink-0 items-center justify-center rounded-base border-2 border-border bg-ph-light-beige/75 p-1 shadow-xs"
              style={
                isStageAssetTransitioning(props.stageId)
                  ? { 'view-transition-name': STAGE_ASSET_TRANSITION_NAME }
                  : undefined
              }
            >
              <img src={assetSrc()} alt={props.assetAlt} class="size-full object-contain [image-rendering:pixelated]" />
            </div>

            <div class="flex flex-col gap-0.5">
              <div class="flex items-center gap-2">
                <span class="font-display text-xs font-bold text-ph-warm-red">Chapter 05</span>
                <span class="rounded-sm border border-border/35 bg-ph-light-beige/70 px-1.5 py-0.5 text-[11px] font-semibold text-foreground/80 tabular-nums">
                  2025 — Next
                </span>
              </div>
              <DialogTitle class="font-display text-2xl leading-tight font-extrabold text-foreground">
                Imagining PostHog
              </DialogTitle>
              <p class="text-sm text-muted-foreground">
                Interactive timeline — pick how you'd play each milestone ({completedCount()} /{' '}
                {IMAGINATION_TIMELINE.length} chosen)
              </p>
            </div>
          </div>

          <DialogClose
            render={(p) => <KeycapButton.Keycap size="default" hotkey="Escape" onPress={handleClose} {...p} />}
          />
        </DialogHeader>

        {/* Milestone Stepper Rail */}
        <nav aria-label="PostHog timeline milestones" class="shrink-0">
          <ol class="grid grid-cols-4 gap-3">
            <For each={IMAGINATION_TIMELINE}>
              {(beat, idx) => {
                const isCurrent = () => activeIndex() === idx()
                const picked = () => picks()[beat.id]
                return (
                  <li>
                    <button
                      type="button"
                      aria-current={isCurrent() ? 'step' : undefined}
                      onClick={() => goToBeat(idx())}
                      class={cn(
                        'group flex w-full cursor-pointer items-center gap-3 rounded-base border-2 px-3 py-2.5 text-left transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5',
                        isCurrent()
                          ? 'border-border bg-ph-mustard-yellow text-ph-pure-black shadow-xs'
                          : picked()
                            ? 'border-border bg-card text-foreground shadow-2xs hover:bg-ph-light-beige/70'
                            : 'border-border/50 bg-card/60 text-muted-foreground hover:border-border hover:bg-card',
                      )}
                    >
                      <span
                        class={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-sm border-2 font-display text-sm font-bold',
                          picked()
                            ? 'border-border bg-ph-soft-green text-ph-pure-black'
                            : isCurrent()
                              ? 'border-border bg-notebook-bg text-ph-pure-black'
                              : 'border-border/50 bg-ph-light-beige/60 text-foreground',
                        )}
                      >
                        <Show when={picked()} fallback={idx() + 1}>
                          <CheckIcon class="size-4 stroke-3" />
                        </Show>
                      </span>

                      <span class="flex min-w-0 flex-col">
                        <span class="truncate font-display text-base leading-tight font-bold">{beat.milestone}</span>
                        <span
                          class={cn(
                            'truncate text-xs',
                            isCurrent() ? 'text-ph-pure-black/80' : 'text-muted-foreground',
                          )}
                        >
                          {picked() ? picked()!.tag : beat.subtitle}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              }}
            </For>
          </ol>
        </nav>

        {/* Main Notebook Card */}
        <Card variant="scenery" surface="notebook" class="min-h-0 flex-1 overflow-y-auto p-6 shadow-sm">
          <CardContent class="flex w-full flex-col gap-5 text-base">
            <div class="flex flex-col gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center rounded-sm border-2 border-border bg-ph-warm-red px-2.5 py-0.5 font-display text-sm font-bold text-ph-pure-white">
                  {currentBeat().milestone}
                </span>
                <span class="text-sm font-medium text-muted-foreground">{currentBeat().subtitle}</span>
              </div>

              <h3
                ref={beatHeadingRef}
                tabIndex={-1}
                class="font-display text-3xl leading-snug font-extrabold text-foreground outline-none"
              >
                {currentBeat().headline}
              </h3>

              <p class="max-w-[70ch] text-base leading-relaxed text-foreground/90">{currentBeat().scenario}</p>
            </div>

            {/* 2 Branching Choices */}
            <div class="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
              <For each={currentBeat().choices}>
                {(choice) => {
                  const isSelected = () => currentPick()?.id === choice.id
                  return (
                    <button
                      type="button"
                      aria-pressed={isSelected()}
                      onClick={() => selectChoice(choice)}
                      class={cn(
                        'group flex cursor-pointer flex-col gap-2.5 rounded-base border-2 p-4 text-left transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:shadow-none',
                        isSelected()
                          ? 'border-ph-dark-cornflower-blue bg-ph-mustard-yellow/25 shadow-xs'
                          : 'border-border bg-card shadow-xs hover:bg-ph-light-beige/70',
                      )}
                    >
                      <div class="flex w-full items-center justify-between gap-2">
                        <span class="inline-flex items-center gap-2">
                          <kbd
                            class={cn(
                              'inline-flex size-7 items-center justify-center rounded-sm border-2 border-border font-display text-sm font-bold shadow-2xs',
                              isSelected()
                                ? 'bg-ph-dark-cornflower-blue text-ph-pure-white'
                                : 'bg-notebook-bg text-foreground',
                            )}
                          >
                            {choice.key}
                          </kbd>
                          <span class="text-xs font-semibold text-muted-foreground">{choice.tag}</span>
                        </span>

                        <Show when={isSelected()}>
                          <span class="inline-flex items-center gap-1 rounded-sm border border-border bg-ph-soft-green px-2 py-0.5 text-xs font-semibold text-ph-pure-black">
                            <CheckIcon class="size-3.5 stroke-3" />
                            Chosen
                          </span>
                        </Show>
                      </div>

                      <div class="font-display text-xl leading-snug font-bold text-foreground">{choice.label}</div>
                      <p class="text-sm leading-relaxed text-muted-foreground">{choice.summary}</p>
                    </button>
                  )
                }}
              </For>
            </div>

            {/* Outcome Reveal */}
            <Show when={currentPick()}>
              {(picked) => (
                <div
                  data-surface="paper"
                  class="flex w-full flex-col gap-3 rounded-base border-2 border-l-6 border-border border-l-ph-warm-red bg-card p-4 shadow-xs"
                >
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-col gap-0.5">
                      <span class="text-xs font-semibold text-ph-warm-red">Imagined outcome</span>
                      <h4 class="font-display text-2xl font-bold text-foreground">{picked().outcomeTitle}</h4>
                    </div>

                    <Show when={!isLastBeat()}>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={goNext}
                        class="border-2 border-border bg-ph-mustard-yellow font-display text-sm font-bold text-ph-pure-black shadow-2xs hover:bg-ph-mustard-yellow/85 active:translate-y-0.5 active:shadow-none"
                      >
                        Next: {IMAGINATION_TIMELINE[activeIndex() + 1]!.milestone}
                        <ArrowRightIcon class="size-4" />
                      </Button>
                    </Show>
                  </div>

                  <p class="max-w-[72ch] text-base leading-relaxed text-foreground/90">{picked().outcomeBody}</p>
                </div>
              )}
            </Show>

            {/* Final Summary Card on Year 1 once all 4 beats are chosen */}
            <Show when={allCompleted() && isLastBeat()}>
              <Separator variant="thick" />
              <div
                data-surface="paper"
                class="flex w-full flex-col gap-4 rounded-base border-2 border-border bg-ph-light-beige/75 p-5 shadow-sm"
              >
                <div class="flex flex-wrap items-start justify-between gap-4">
                  <div class="flex flex-col gap-1">
                    <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-ph-dark-cornflower-blue">
                      <SparklesIcon class="size-3.5" />
                      Your PostHog Run
                    </span>
                    <h4 class="font-display text-2xl font-extrabold text-foreground">{runSummary().title}</h4>
                    <p class="max-w-[70ch] text-sm leading-relaxed text-foreground/90">{runSummary().summary}</p>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleReplay}
                    class="shrink-0 border-2 border-border bg-card font-display text-sm font-bold text-foreground shadow-2xs hover:bg-ph-mustard-yellow active:translate-y-0.5 active:shadow-none"
                  >
                    <RotateCcwIcon class="size-4" />
                    Replay
                  </Button>
                </div>

                <ol class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <For each={IMAGINATION_TIMELINE}>
                    {(beat) => {
                      const chosen = () => picks()[beat.id]
                      return (
                        <li class="flex flex-col gap-0.5 rounded-sm border-2 border-border bg-card px-3 py-2">
                          <span class="text-xs font-semibold text-muted-foreground">{beat.milestone}</span>
                          <span class="font-display text-sm leading-snug font-bold text-foreground">
                            {chosen()?.tag}
                          </span>
                          <span class="line-clamp-2 text-xs text-muted-foreground">{chosen()?.label}</span>
                        </li>
                      )
                    }}
                  </For>
                </ol>
              </div>
            </Show>
          </CardContent>
        </Card>

        {/* Footer Navigation & Keyboard Hints */}
        <div class="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={activeIndex() === 0}
              onClick={goPrev}
              class="border-2 border-border bg-card font-display text-sm font-bold shadow-2xs active:translate-y-0.5 active:shadow-none"
            >
              <ArrowLeftIcon class="size-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isLastBeat()}
              onClick={goNext}
              class="border-2 border-border bg-card font-display text-sm font-bold shadow-2xs active:translate-y-0.5 active:shadow-none"
            >
              Next
              <ArrowRightIcon class="size-4" />
            </Button>
            <Show when={completedCount() > 0}>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReplay}
                class="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcwIcon class="size-3.5" />
                Replay
              </Button>
            </Show>
          </div>

          <div class="flex items-center gap-3 text-xs text-muted-foreground">
            <span>
              <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">←</kbd>{' '}
              <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">→</kbd> steps
            </span>
            <span>
              <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">1</kbd>{' '}
              <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">2</kbd>{' '}
              choose
            </span>
            <span>
              <kbd class="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-foreground">Esc</kbd>{' '}
              close
            </span>
          </div>
        </div>
      </div>
    </InteractiveNode.Dialog>
  )
}
