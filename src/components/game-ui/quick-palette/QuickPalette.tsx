import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogOverlay, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from 'cn'
import { createMemo, createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js'
import {
  createInitialPaletteState,
  filterCommands,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type PaletteCategory,
  type PaletteState,
  type QuickCommand,
} from './state'

export interface QuickPaletteProps {
  commands?: readonly QuickCommand[]
  initialOpen?: boolean
  initialPinnedIds?: readonly string[]
  onExecute?: (command: QuickCommand) => void
}

export const DEFAULT_QUICK_COMMANDS: readonly QuickCommand[] = [
  { id: 'scene.recenter', label: 'Recenter camera', category: 'scene', shortcut: 'C', keywords: ['view', 'focus'], description: 'Snap the camera back to your character' },
  { id: 'scene.next-stage', label: 'Go to next stage', category: 'scene', shortcut: 'N', keywords: ['tour', 'advance'], description: 'Walk to the next career stop' },
  { id: 'scene.map', label: 'Open world map', category: 'scene', shortcut: 'M', keywords: ['overview', 'navigate'], description: 'See every exhibit at a glance' },
  { id: 'audio.mute', label: 'Toggle mute', category: 'audio', shortcut: '⌘M', keywords: ['sound', 'silence'], description: 'Mute or unmute all game audio' },
  { id: 'audio.music', label: 'Toggle background music', category: 'audio', shortcut: '⇧M', keywords: ['soundtrack'], description: 'Turn the ambient score on or off' },
  { id: 'social.chat', label: 'Open chat', category: 'social', shortcut: 'T', keywords: ['message', 'talk'], description: 'Send a message to visitors nearby' },
  { id: 'social.wave', label: 'Wave hello', category: 'social', shortcut: 'W', keywords: ['emote', 'greet'], description: 'Play a wave emote' },
  { id: 'social.call', label: 'Start voice call', category: 'social', shortcut: '⌘⇧V', keywords: ['rtc', 'voice'], description: 'Requires another visitor in range', disabled: true },
  { id: 'debug.panel', label: 'Toggle debug panel', category: 'debug', shortcut: '⌘⇧D', keywords: ['dev', 'inspect'], description: 'Show engine and FPS readouts' },
  { id: 'debug.colliders', label: 'Show colliders', category: 'debug', shortcut: '⌘⇧C', keywords: ['collision', 'hitbox'], description: 'Outline walkable and blocked areas' },
]

const CATEGORIES: readonly { id: PaletteCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'scene', label: 'Scene' },
  { id: 'audio', label: 'Audio' },
  { id: 'social', label: 'Social' },
  { id: 'debug', label: 'Debug' },
]

const FOCUS_RING =
  'outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background'

function Kbd(props: { children: JSX.Element; class?: string }) {
  return (
    <kbd
      class={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-background px-1 font-mono text-[11px] text-muted-foreground',
        props.class,
      )}
    >
      {props.children}
    </kbd>
  )
}

export function QuickPalette(props: QuickPaletteProps): JSX.Element {
  const [state, setState] = createSignal<PaletteState>(
    createInitialPaletteState({ open: props.initialOpen, pinnedIds: props.initialPinnedIds }),
  )
  const commands = () => props.commands ?? DEFAULT_QUICK_COMMANDS
  const visible = createMemo(() => filterCommands(commands(), state()))
  const pinnedSet = createMemo(() => new Set(state().pinnedIds))
  const countFor = (category: PaletteCategory) =>
    filterCommands(commands(), { ...state(), query: state().query, category }).length

  const update = (fn: (s: PaletteState) => PaletteState) => setState((s) => fn(s))
  const ensureEnabledActive = () => {
    const list = visible()
    const cur = list[state().activeIndex]
    if (!cur || cur.disabled) update((s) => moveSelection({ ...s, activeIndex: -1 }, 1, list))
  }

  const execute = (cmd: QuickCommand | undefined) => {
    if (!cmd || cmd.disabled) return
    update((s) => recordExecution(s, cmd.id))
    props.onExecute?.(cmd)
  }

  const onGlobalKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      update((s) => setOpen(s, !s.open))
      if (state().open) ensureEnabledActive()
    }
  }
  onMount(() => {
    window.addEventListener('keydown', onGlobalKey)
    if (state().open) ensureEnabledActive()
  })
  onCleanup(() => window.removeEventListener('keydown', onGlobalKey))

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      update((s) => moveSelection(s, e.key === 'ArrowDown' ? 1 : -1, visible()))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      execute(visible()[state().activeIndex])
    } else if ((e.key === 'p' || e.key === 'P') && !(e.target instanceof HTMLInputElement)) {
      const cmd = visible()[state().activeIndex]
      if (cmd) update((s) => togglePin(s, cmd.id))
    } else if (e.key === 'Escape') {
      e.preventDefault()
      update((s) => setOpen(s, false))
    }
  }

  const resetFilters = () => {
    update((s) => setCategory(setQuery(s, ''), 'all'))
    ensureEnabledActive()
  }

  let inputRef: HTMLInputElement | undefined

  return (
    <>
      <button
        type="button"
        data-surface="hud"
        aria-label="Open command palette (Cmd+K)"
        aria-haspopup="dialog"
        aria-expanded={state().open}
        onClick={() => {
          update((s) => setOpen(s, true))
          ensureEnabledActive()
        }}
        class={cn(
          'inline-flex h-8 items-center gap-2 rounded-base border border-border bg-card px-2.5 font-sans text-sm text-card-foreground transition-[background-color,border-color] duration-(--duration-fast) ease-(--ease-out) hover:bg-surface-hover motion-reduce:transition-none',
          FOCUS_RING,
        )}
      >
        <span>Commands</span>
        <Kbd>⌘K</Kbd>
      </button>

      <Dialog
        surface="hud"
        open={state().open}
        onOpenChange={(open) => {
          update((s) => setOpen(s, open))
          if (open) ensureEnabledActive()
        }}
      >
        <DialogOverlay class="motion-reduce:animate-none" />
        <DialogContent
          surface="hud"
          initialFocus={() => inputRef ?? null}
          onKeyDown={onListKey}
          class="top-[15vh] max-w-xl translate-y-0 gap-0 overflow-hidden p-0 font-sans motion-reduce:animate-none"
        >
          <DialogTitle class="sr-only">Command palette</DialogTitle>
          <DialogDescription class="sr-only">Search, pin and run game commands.</DialogDescription>

          <div class="flex items-center gap-2 border-b border-border p-3">
            <Input
              ref={(el) => (inputRef = el)}
              autofocus
              role="combobox"
              aria-expanded="true"
              aria-controls="quick-palette-list"
              aria-activedescendant={
                visible()[state().activeIndex] ? `qp-row-${visible()[state().activeIndex]!.id}` : undefined
              }
              aria-label="Search commands"
              placeholder="Search commands…"
              value={state().query}
              onInput={(e) => {
                update((s) => setQuery(s, e.currentTarget.value))
                ensureEnabledActive()
              }}
            />
            <Show when={state().query.length > 0}>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Clear search"
                onClick={() => {
                  update((s) => setQuery(s, ''))
                  ensureEnabledActive()
                  inputRef?.focus()
                }}
              >
                Clear
              </Button>
            </Show>
          </div>

          <div role="tablist" aria-label="Command categories" class="flex flex-wrap gap-1 border-b border-border px-3 py-2">
            <For each={CATEGORIES}>
              {(cat) => {
                const selected = () => state().category === cat.id
                return (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selected()}
                    onClick={() => {
                      update((s) => setCategory(s, cat.id))
                      ensureEnabledActive()
                    }}
                    class={cn(
                      'inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-xs transition-[background-color,color] duration-(--duration-fast) ease-(--ease-out) motion-reduce:transition-none',
                      selected() ? 'bg-surface-pressed text-foreground' : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground',
                      FOCUS_RING,
                    )}
                  >
                    {cat.label}
                    <Badge variant="outline" class="h-4.5 px-1.5 font-mono text-[10px]">
                      {countFor(cat.id)}
                    </Badge>
                  </button>
                )
              }}
            </For>
          </div>

          <Show
            when={visible().length > 0}
            fallback={
              <div class="flex flex-col items-center gap-3 px-6 py-10 text-center">
                <p class="text-sm font-medium text-foreground">
                  {state().category === 'pinned' && !state().query.trim()
                    ? 'No pinned commands yet'
                    : `No commands match “${state().query.trim()}”`}
                </p>
                <p class="text-xs text-muted-foreground">
                  {state().category === 'pinned' && !state().query.trim()
                    ? 'Press P on a highlighted command, or use its pin button, to keep it at the top.'
                    : 'Try a different word, or search across every category.'}
                </p>
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              </div>
            }
          >
            <ul id="quick-palette-list" role="listbox" aria-label="Commands" class="max-h-80 overflow-y-auto p-1.5">
              <For each={visible()}>
                {(cmd, i) => {
                  const active = () => state().activeIndex === i()
                  const pinned = () => pinnedSet().has(cmd.id)
                  const firstUnpinned = () => i() > 0 && !pinned() && pinnedSet().has(visible()[i() - 1]!.id)
                  return (
                    <>
                      <Show when={firstUnpinned()}>
                        <li role="presentation" class="mx-2 my-1 border-t border-border" />
                      </Show>
                      <li
                        id={`qp-row-${cmd.id}`}
                        role="option"
                        aria-selected={active()}
                        aria-disabled={cmd.disabled ? 'true' : undefined}
                        onPointerMove={() => {
                          if (!cmd.disabled && !active()) update((s) => ({ ...s, activeIndex: i() }))
                        }}
                        onClick={() => execute(cmd)}
                        class={cn(
                          'group flex items-center gap-3 rounded-base px-2.5 py-2 text-sm transition-[background-color] duration-(--duration-fast) ease-(--ease-out) motion-reduce:transition-none',
                          active() && 'bg-surface-hover',
                          cmd.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
                        )}
                      >
                        <div class="flex min-w-0 flex-1 flex-col">
                          <span class="flex items-center gap-1.5 truncate text-foreground">
                            <Show when={pinned()}>
                              <span aria-hidden="true" class="text-primary">
                                ★
                              </span>
                            </Show>
                            {cmd.label}
                          </span>
                          <Show when={cmd.description}>
                            <span class="truncate text-xs text-muted-foreground">{cmd.description}</span>
                          </Show>
                        </div>
                        <Show when={cmd.shortcut}>
                          <Kbd>{cmd.shortcut}</Kbd>
                        </Show>
                        <button
                          type="button"
                          aria-pressed={pinned()}
                          aria-label={pinned() ? `Unpin ${cmd.label}` : `Pin ${cmd.label}`}
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation()
                            update((s) => togglePin(s, cmd.id))
                          }}
                          class={cn(
                            'inline-flex size-6 items-center justify-center rounded-sm text-xs transition-[background-color,color] duration-(--duration-fast) ease-(--ease-out) hover:bg-surface-pressed motion-reduce:transition-none',
                            pinned() ? 'text-primary' : 'text-muted-foreground',
                            FOCUS_RING,
                          )}
                        >
                          {pinned() ? '★' : '☆'}
                        </button>
                      </li>
                    </>
                  )
                }}
              </For>
            </ul>
          </Show>

          <div class="flex items-center gap-3 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
            <span class="inline-flex items-center gap-1"><Kbd>↑↓</Kbd> Navigate</span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1"><Kbd>↵</Kbd> Run</span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1"><Kbd>P</Kbd> Pin</span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1"><Kbd>Esc</Kbd> Close</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
