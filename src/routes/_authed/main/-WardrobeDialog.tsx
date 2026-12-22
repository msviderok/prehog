import { SOUNDS } from '@/audio'
import { KeycapButton, KeycapDown, KeycapLeft, KeycapRight, KeycapUp } from '@/components/game-ui/KeycapButton'
import { DialogTitle } from '@/components/ui/dialog'
import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import { signInPrompt } from '@/lib/signInPrompt'
import { HAT_INDEX, HATS_BY_INDEX, SKIN_INDEX, SKINS_BY_INDEX } from '@/lib/constants'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { cn } from 'cn'
import useEmblaCarousel from 'embla-carousel-solid'
import { DicesIcon, LockIcon } from 'lucide-solid'
import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  onMount,
  Show,
  type ParentProps,
} from 'solid-js'
import { useGlobalState } from '../-components/GlobalStateContext'

const HATS = Object.values(HAT_INDEX) as number[]
const SKINS = Object.values(SKIN_INDEX) as number[]

type PoseId = 'idle' | 'walk' | 'wave' | 'jump'

const POSE_OPTIONS: { id: PoseId; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'wave', label: 'Wave' },
  { id: 'jump', label: 'Jump' },
]

function formatName(slug: string | undefined): string {
  if (!slug) return ''
  return slug
    .split('-')
    .map((part) => (part.length > 0 ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ')
}

function playSkinSound() {
  SOUNDS.ui.carouselChangeSlideVertical.play()
}

function playHatSound() {
  SOUNDS.ui.carouselChangeSlideHorizontal.play()
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function WardrobeDialog() {
  const { interaction, player } = useGlobalState()
  const updateVisuals = useSingleFlightMutation(api.gameState.updateVisuals)

  const [pose, setPose] = createSignal<PoseId>('idle')
  const [diceSpins, setDiceSpins] = createSignal(0)
  const [saving, setSaving] = createSignal(false)
  const [saveError, setSaveError] = createSignal<string | null>(null)

  const hats = createMemo(() => (player.isAdmin() ? HATS : HATS.filter((i) => i !== HAT_INDEX.admin)))
  const worn = () => ({
    hat: player.hat() ?? HAT_INDEX.painter,
    skin: player.skin() ?? SKIN_INDEX.hog,
  })
  const [saved, setSaved] = createSignal(worn())

  const [draftSkin, setDraftSkin] = createSignal<number>(saved().skin)
  const [draftHat, setDraftHat] = createSignal<number>(saved().hat)

  // Signed in from this very dialog: unlock it with whatever they wear now.
  createEffect(
    on(
      guest.playing,
      () => {
        const look = worn()
        setSaved(look)
        setDraftSkin(look.skin)
        setDraftHat(look.hat)
      },
      { defer: true },
    ),
  )

  const currentSkin = draftSkin
  const currentHat = draftHat
  const currentSkinName = createMemo(() => SKINS_BY_INDEX[currentSkin()] ?? 'hog')
  const currentHatName = createMemo(() => HATS_BY_INDEX[currentHat()] ?? 'painter')
  const currentSkinPos = createMemo(() => Math.max(0, SKINS.indexOf(currentSkin())))
  const currentHatPos = createMemo(() => Math.max(0, hats().indexOf(currentHat())))
  const hasChanges = createMemo(
    () => !guest.playing() && (currentSkin() !== saved().skin || currentHat() !== saved().hat),
  )
  const nickname = createMemo(() => `${formatName(currentHatName())} ${formatName(currentSkinName())}`)

  const selectSkin = (skinId: number, silent = false) => {
    if (skinId === currentSkin()) return
    setSaveError(null)
    setDraftSkin(skinId)
    if (!silent) playSkinSound()
  }

  const selectHat = (hatId: number, silent = false) => {
    if (hatId === currentHat()) return
    setSaveError(null)
    setDraftHat(hatId)
    if (!silent) playHatSound()
  }

  const stepSkin = (delta: number) => {
    const nextIdx = (currentSkinPos() + delta + SKINS.length) % SKINS.length
    selectSkin(SKINS[nextIdx]!)
  }

  const stepHat = (delta: number) => {
    const list = hats()
    const nextIdx = (currentHatPos() + delta + list.length) % list.length
    selectHat(list[nextIdx]!)
  }

  const randomizeLook = () => {
    const list = hats()
    const nextSkin = SKINS[Math.floor(Math.random() * SKINS.length)]!
    let nextHat = list[Math.floor(Math.random() * list.length)]!
    if (nextSkin === currentSkin() && nextHat === currentHat() && list.length > 1) {
      nextHat = list[(currentHatPos() + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length]!
    }
    batch(() => {
      setSaveError(null)
      setDraftSkin(nextSkin)
      setDraftHat(nextHat)
      setDiceSpins((n) => n + 1)
      // Guests can only roll the dice, so there is nothing to confirm: they wear it right away.
      if (guest.playing()) {
        player.setSkin(nextSkin)
        player.setHat(nextHat)
        guest.saveLook({ skin: nextSkin, hat: nextHat })
      }
    })
    playHatSound()
  }

  let finished = false

  const confirmLook = async () => {
    if (saving()) return
    setSaving(true)
    setSaveError(null)
    const nextHat = currentHat()
    const nextSkin = currentSkin()
    try {
      await updateVisuals.mutate({ hat: nextHat, skin: nextSkin })
      finished = true
      batch(() => {
        player.setHat(nextHat)
        player.setSkin(nextSkin)
        interaction.finish('confirm')
      })
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save look. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const discardLook = () => {
    if (saving()) return
    finished = true
    interaction.finish('cancel')
  }

  onCleanup(() => {
    if (!finished && interaction.isActive()) {
      interaction.finish('cancel')
    }
  })

  return (
    <div class="@container relative flex size-full min-h-0 flex-col gap-3 font-display">
      {/* Live status announcement for keyboard & screen reader users */}
      <div class="sr-only" aria-live="polite" aria-atomic="true">
        {`Selected ${nickname()}`}
      </div>

      {/* Compact Top Header with Actions */}
      <header class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b-2 border-ph-pure-black/15 pb-2.5">
        <DialogTitle class="font-display text-2xl leading-none font-extrabold tracking-tight text-ph-pure-black">
          Wardrobe
        </DialogTitle>

        <div class="flex flex-wrap items-center gap-2">
          <Show when={hasChanges()}>
            <span class="text-xs font-bold text-ph-warm-red">Unsaved</span>
          </Show>

          <KeycapButton.Keycap
            size="sm"
            hotkey="R"
            label="R"
            sound={{ keydown: null, keyup: null }}
            class="h-9 gap-1.5 px-2.5 text-xs"
            onPress={randomizeLook}
          >
            <DicesIcon
              aria-hidden="true"
              class="size-3.5 transition-transform duration-200 ease-out"
              style={{ transform: `rotate(${diceSpins() * 180}deg)` }}
            />
            <span class="text-xs font-extrabold">Randomize</span>
          </KeycapButton.Keycap>

          <span aria-hidden="true" class="mx-0.5 h-5 w-0.5 bg-ph-pure-black/15" />

          <KeycapButton.Keycap
            size="sm"
            hotkey="Escape"
            label="Esc"
            disabled={saving()}
            class="h-9 gap-1.5 px-3 text-xs"
            onPress={discardLook}
          >
            <span class="text-xs font-extrabold text-muted-foreground">{guest.playing() ? 'Done' : 'Discard'}</span>
          </KeycapButton.Keycap>

          <Show when={!guest.playing()}>
            <KeycapButton.Keycap
              size="sm"
              hotkey="Mod+Enter"
              label="⌘↵"
              disabled={saving()}
              class="h-9 gap-1.5 bg-ph-mustard-yellow px-3.5 text-xs hover:bg-ph-mustard-yellow/90"
              onPress={() => void confirmLook()}
            >
              <span class="text-xs font-extrabold text-ph-pure-black">{saving() ? 'Saving…' : 'Save look'}</span>
            </KeycapButton.Keycap>
          </Show>
        </div>
      </header>

      <Show when={saveError()}>
        {(msg) => (
          <div
            role="alert"
            class="shrink-0 rounded-base border-2 border-ph-pure-black bg-ph-warm-red/15 px-3 py-1.5 text-xs font-extrabold text-ph-warm-red"
          >
            {msg()}
          </div>
        )}
      </Show>

      {/* Main Stage: Vertical Skin Carousel + Cornflower Spotlight Mirror */}
      <div class="grid min-h-0 flex-1 grid-cols-[118px_minmax(0,1fr)] gap-3">
        <Lockable label="Sign in to pick">
          <SkinVerticalCarousel
            locked={guest.playing()}
            class="h-full"
            currentSkin={currentSkin()}
            skinPos={currentSkinPos()}
            onSelect={(id) => selectSkin(id)}
            onStep={stepSkin}
          />
        </Lockable>

        {/* Cornflower Fitting-Room Mirror */}
        <div class="relative flex min-h-56 items-center justify-center overflow-hidden rounded-lg border-2 border-ph-pure-black bg-ph-very-dark-cornflower-blue text-ph-pure-white shadow-sm">
          {/* Radial spotlight using locked palette tokens */}
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, color-mix(in oklch, var(--ph-cornflower-blue) 45%, transparent) 0%, color-mix(in oklch, var(--ph-dark-cornflower-blue) 25%, transparent) 48%, transparent 74%)',
            }}
          />

          {/* Inner mirror frame line */}
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-2.5 rounded-base border border-ph-light-cornflower-blue/15"
          />

          {/* Top Bar inside Mirror: Unified Nickname (left) + Pose Chips (right) */}
          <div class="pointer-events-none absolute inset-x-4 top-3.5 z-20 flex flex-wrap items-center justify-between gap-2">
            <span class="rounded-base border-2 border-ph-pure-black bg-ph-mustard-yellow px-3 py-1 text-sm font-extrabold text-ph-pure-black shadow-xs">
              {nickname()}
            </span>

            <div
              role="group"
              aria-label="Preview pose"
              class="pointer-events-auto flex items-center gap-1 rounded-base border-2 border-ph-pure-black bg-ph-very-dark-cornflower-blue/85 p-1 shadow-xs backdrop-blur-xs"
            >
              <For each={POSE_OPTIONS}>
                {(option) => {
                  const active = () => pose() === option.id
                  return (
                    <button
                      type="button"
                      aria-pressed={active()}
                      onClick={() => setPose(option.id)}
                      class={cn(
                        'cursor-pointer rounded-sm border-2 px-2 py-0.5 text-xs font-extrabold transition-[transform,background-color,border-color,color] duration-120 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:scale-[0.96]',
                        active()
                          ? 'border-ph-pure-black bg-ph-mustard-yellow text-ph-pure-black shadow-2xs'
                          : 'border-transparent bg-transparent text-ph-light-cornflower-blue hover:border-ph-light-cornflower-blue/30 hover:bg-ph-dark-cornflower-blue/40',
                      )}
                    >
                      {option.label}
                    </button>
                  )
                }}
              </For>
            </div>
          </div>

          {/* Ground shadow under hog */}
          <div
            aria-hidden="true"
            class="pointer-events-none absolute bottom-10 left-1/2 h-5 w-44 -translate-x-1/2 rounded-full bg-ph-pure-black/45 blur-xs"
          />

          {/* Giant Live Sprite Preview — keyed on skin+pose so body & hat animations always start at t=0 in lockstep */}
          <div class="relative z-10 flex size-full items-center justify-center p-6 pt-12">
            <div class="@container relative aspect-square h-[min(100%,300px)] max-w-full origin-bottom">
              <Show when={`${currentSkinName()}-${pose()}`} keyed>
                {(_key) => (
                  <div
                    class={cn(
                      'player player-with-hat top-1/2 left-1/2 [--original-player-width:100cqw] [--tx:0] [--ty:0]',
                      prefersReducedMotion() && 'animate-none [--hat-animation:none]',
                    )}
                    data-action={prefersReducedMotion() ? 'idle' : pose()}
                    data-is-walking={!prefersReducedMotion() && pose() === 'walk' ? 1 : 0}
                    data-skin={currentSkinName()}
                    data-hat={currentHat()}
                  />
                )}
              </Show>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Hat Carousel Tray (Single-column label/keycaps + smoothly centered Embla carousel) */}
      <Lockable label="Sign in to pick exact skin & hat">
        <div
          data-surface="notebook"
          class="flex shrink-0 items-center gap-3 rounded-lg border-2 border-ph-pure-black bg-notebook-bg notebook px-3.5 py-2.5 shadow-sm"
        >
          {/* Single column: Hats counter on top, A/D keycaps below */}
          <div class="flex w-[104px] shrink-0 flex-col items-center gap-1.5">
            <div class="flex items-baseline gap-1">
              <span class="text-xs font-extrabold text-ph-pure-black">Hats</span>
              <span class="text-[11px] font-bold text-ph-warm-red tabular-nums">
                {currentHatPos() + 1}/{hats().length}
              </span>
            </div>
            <div class="flex items-center gap-1.5">
              <KeycapLeft
                size="sm"
                aria-label="Previous hat"
                disabled={guest.playing()}
                sound={{ keydown: null, keyup: null }}
                onPress={() => stepHat(-1)}
                onHold={() => stepHat(-1)}
              />
              <KeycapRight
                size="sm"
                aria-label="Next hat"
                disabled={guest.playing()}
                sound={{ keydown: null, keyup: null }}
                onPress={() => stepHat(1)}
                onHold={() => stepHat(1)}
              />
            </div>
          </div>

          {/* Smoothly centered horizontal Embla Hat Carousel */}
          <HatHorizontalCarousel
            hats={hats()}
            currentHat={currentHat()}
            onSelect={(id) => selectHat(id)}
            onStep={stepHat}
          />
        </div>
      </Lockable>
    </div>
  )
}

/** Guests see what they could choose from, dimmed, with the way to unlock it on top. */
function Lockable(props: ParentProps<{ label: string }>) {
  return (
    <div class="relative min-h-0 shrink-0">
      <div
        inert={guest.playing()}
        class={cn('h-full transition-opacity duration-200 ease-out', guest.playing() && 'opacity-35')}
      >
        {props.children}
      </div>
      <Show when={guest.playing()}>
        <div class="absolute inset-0 grid place-items-center p-2">
          <button
            type="button"
            class="flex cursor-pointer items-center justify-center gap-2 rounded-base border-2 border-ph-pure-black bg-ph-mustard-yellow px-3 py-2 text-center font-display text-sm leading-tight font-extrabold text-ph-pure-black shadow-xs transition-transform duration-120 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:scale-[0.97]"
            onClick={() => signInPrompt.open('wardrobe')}
          >
            <LockIcon aria-hidden="true" class="size-4 shrink-0" />
            {props.label}
          </button>
        </div>
      </Show>
    </div>
  )
}

/* ============================================================================
 * Vertical Skin Carousel (W / S spatially aligned reel with live skin thumbs)
 * ============================================================================ */
function SkinVerticalCarousel(props: {
  class?: string
  locked: boolean
  currentSkin: number
  skinPos: number
  onSelect: (skinId: number) => void
  onStep: (delta: number) => void
}) {
  const initialSnap = Math.max(0, SKINS.indexOf(props.currentSkin))
  const [viewportRef, emblaApi] = useEmblaCarousel(() => ({
    loop: true,
    axis: 'y',
    align: 'center',
    startSnap: initialSnap,
    duration: prefersReducedMotion() ? 0 : 18,
  }))

  onMount(() => {
    const carousel = emblaApi()
    const handleSelect = () => {
      if (!carousel) return
      const idx = carousel.selectedSnap()
      const next = SKINS[idx]
      if (next != null && next !== props.currentSkin) {
        props.onSelect(next)
      }
    }
    carousel?.on('select', handleSelect)
    onCleanup(() => {
      carousel?.off('select', handleSelect)
    })
  })

  createEffect(() => {
    const carousel = emblaApi()
    const targetIdx = SKINS.indexOf(props.currentSkin)
    if (carousel && targetIdx >= 0 && carousel.selectedSnap() !== targetIdx) {
      carousel.goTo(targetIdx, prefersReducedMotion())
    }
  })

  let wheelCooldown = 0
  const handleWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaY) < 12) return
    e.preventDefault()
    const now = performance.now()
    if (now - wheelCooldown < 140) return
    wheelCooldown = now
    props.onStep(e.deltaY > 0 ? 1 : -1)
  }

  return (
    <section
      data-surface="notebook"
      aria-label="Skin selector"
      onWheel={handleWheel}
      class={cn(
        'flex min-h-0 flex-col items-center justify-between gap-2 rounded-lg border-2 border-ph-pure-black bg-notebook-bg notebook p-2.5 shadow-sm',
        props.class,
      )}
    >
      {/* Header + W Up Keycap */}
      <div class="flex shrink-0 flex-col items-center gap-1.5">
        <div class="flex items-baseline gap-1">
          <span class="text-xs font-extrabold text-ph-pure-black">Skin</span>
          <span class="text-[11px] font-bold text-ph-warm-red tabular-nums">
            {props.skinPos + 1}/{SKINS.length}
          </span>
        </div>
        <KeycapUp
          size="sm"
          aria-label="Previous skin"
          disabled={props.locked}
          sound={{ keydown: null, keyup: null }}
          onPress={() => props.onStep(-1)}
          onHold={() => props.onStep(-1)}
        />
      </div>

      {/* Vertical Embla Reel */}
      <div
        ref={viewportRef}
        class="relative min-h-0 w-full flex-1 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]"
      >
        <div class="flex h-full flex-col">
          <For each={SKINS}>
            {(skinId) => {
              const slug = SKINS_BY_INDEX[skinId]!
              const active = () => props.currentSkin === skinId
              return (
                <div class="flex min-h-0 shrink-0 grow-0 basis-1/3 items-center justify-center py-1">
                  <button
                    type="button"
                    aria-pressed={active()}
                    onClick={() => props.onSelect(skinId)}
                    class={cn(
                      'flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-base border-2 px-1.5 py-1.5 font-display transition-[transform,opacity,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:scale-[0.96]',
                      active()
                        ? 'scale-100 border-ph-pure-black bg-ph-mustard-yellow text-ph-pure-black opacity-100 shadow-xs'
                        : 'scale-90 border-ph-pure-black/25 bg-card/85 text-foreground opacity-65 hover:border-ph-pure-black hover:opacity-100',
                    )}
                  >
                    <div class="@container relative size-11 shrink-0 overflow-hidden">
                      <div
                        class="player top-1/2 left-1/2 animate-none [--original-player-width:100cqw] [--tx:0] [--ty:0]"
                        data-action="idle"
                        data-skin={slug}
                      />
                    </div>
                    <span class="truncate text-xs leading-none font-extrabold">{formatName(slug)}</span>
                  </button>
                </div>
              )
            }}
          </For>
        </div>
      </div>

      {/* S Down Keycap */}
      <div class="shrink-0">
        <KeycapDown
          size="sm"
          aria-label="Next skin"
          disabled={props.locked}
          sound={{ keydown: null, keyup: null }}
          onPress={() => props.onStep(1)}
          onHold={() => props.onStep(1)}
        />
      </div>
    </section>
  )
}

/* ============================================================================
 * Horizontal Hat Carousel (A / D smoothly scrolls & centers active hat)
 * ============================================================================ */
function HatHorizontalCarousel(props: {
  hats: number[]
  currentHat: number
  onSelect: (hatId: number) => void
  onStep: (delta: number) => void
}) {
  const initialSnap = Math.max(0, props.hats.indexOf(props.currentHat))
  const [viewportRef, emblaApi] = useEmblaCarousel(() => ({
    loop: true,
    axis: 'x',
    align: 'center',
    startSnap: initialSnap,
    duration: prefersReducedMotion() ? 0 : 18,
  }))

  onMount(() => {
    const carousel = emblaApi()
    const handleSelect = () => {
      if (!carousel) return
      const idx = carousel.selectedSnap()
      const next = props.hats[idx]
      if (next != null && next !== props.currentHat) {
        props.onSelect(next)
      }
    }
    carousel?.on('select', handleSelect)
    onCleanup(() => {
      carousel?.off('select', handleSelect)
    })
  })

  createEffect(() => {
    const carousel = emblaApi()
    const targetIdx = props.hats.indexOf(props.currentHat)
    if (carousel && targetIdx >= 0 && carousel.selectedSnap() !== targetIdx) {
      carousel.goTo(targetIdx, prefersReducedMotion())
    }
  })

  let wheelCooldown = 0
  const handleWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (Math.abs(delta) < 12) return
    e.preventDefault()
    const now = performance.now()
    if (now - wheelCooldown < 120) return
    wheelCooldown = now
    props.onStep(delta > 0 ? 1 : -1)
  }

  return (
    <div
      ref={viewportRef}
      role="group"
      aria-label="Hats"
      onWheel={handleWheel}
      class="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] py-1"
    >
      <div class="flex items-center">
        <For each={props.hats}>
          {(hatId) => {
            const slug = HATS_BY_INDEX[hatId]
            const active = () => props.currentHat === hatId
            return (
              <div class="shrink-0 grow-0 px-1.5">
                <button
                  type="button"
                  aria-pressed={active()}
                  onClick={() => props.onSelect(hatId)}
                  class={cn(
                    'min-h-9 cursor-pointer rounded-base border-2 px-3.5 py-1.5 font-display text-sm font-extrabold whitespace-nowrap transition-[transform,opacity,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]',
                    active()
                      ? 'scale-105 border-ph-pure-black bg-ph-mustard-yellow text-ph-pure-black opacity-100 shadow-xs'
                      : 'scale-95 border-ph-pure-black/25 bg-card/90 text-foreground opacity-75 hover:border-ph-pure-black hover:bg-ph-light-beige hover:opacity-100',
                  )}
                >
                  {formatName(slug)}
                </button>
              </div>
            )
          }}
        </For>
      </div>
    </div>
  )
}
