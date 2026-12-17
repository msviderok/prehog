import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { PinIcon, SearchIcon, XIcon } from "lucide-solid";
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from "solid-js";
import {
  PALETTE_CATEGORIES,
  countByCategory,
  createInitialPaletteState,
  filterCommands,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type PaletteCategory,
  type QuickCommand,
} from "./state";

export interface QuickPaletteProps {
  commands?: readonly QuickCommand[];
  initialOpen?: boolean;
  initialPinnedIds?: readonly string[];
  onExecute?: (command: QuickCommand) => void;
}

export const DEFAULT_QUICK_COMMANDS: readonly QuickCommand[] = [
  {
    id: "scene.teleport-home",
    label: "Teleport to spawn",
    category: "scene",
    shortcut: "H",
    keywords: ["home", "spawn", "reset position"],
    description: "Return your hedgehog to the hall entrance",
  },
  {
    id: "scene.next-stage",
    label: "Jump to next tour stage",
    category: "scene",
    shortcut: "⇧→",
    keywords: ["tour", "stage", "career"],
    description: "Skip ahead to the next exhibit on the career tour",
  },
  {
    id: "scene.toggle-markers",
    label: "Toggle world markers",
    category: "scene",
    shortcut: "G",
    keywords: ["pips", "labels", "exhibits"],
    description: "Show or hide exhibit pip markers",
  },
  {
    id: "audio.mute",
    label: "Mute all audio",
    category: "audio",
    shortcut: "M",
    keywords: ["sound", "silence", "volume"],
    description: "Silence music and sound effects",
  },
  {
    id: "audio.music",
    label: "Toggle background music",
    category: "audio",
    shortcut: "⇧M",
    keywords: ["soundtrack", "bgm"],
    description: "Keep effects, stop the soundtrack",
  },
  {
    id: "social.open-chat",
    label: "Open chat",
    category: "social",
    shortcut: "T",
    keywords: ["message", "talk"],
    description: "Focus the chat input",
  },
  {
    id: "social.wave",
    label: "Wave to nearby visitors",
    category: "social",
    shortcut: "W",
    keywords: ["emote", "hello"],
    description: "Play the wave emote",
  },
  {
    id: "social.voice-call",
    label: "Start voice call",
    category: "social",
    shortcut: "⌘⇧V",
    keywords: ["rtc", "call", "mic"],
    description: "No visitors nearby to call",
    disabled: true,
  },
  {
    id: "debug.hitboxes",
    label: "Show collision hitboxes",
    category: "debug",
    shortcut: "⇧D",
    keywords: ["collision", "bounds"],
    description: "Outline walkable areas and colliders",
  },
  {
    id: "debug.fps",
    label: "Toggle FPS overlay",
    category: "debug",
    shortcut: "⇧F",
    keywords: ["performance", "frames", "stats"],
    description: "Show frame timing in the corner",
  },
];

const CATEGORY_LABEL: Record<PaletteCategory, string> = {
  all: "All",
  pinned: "Pinned",
  scene: "Scene",
  audio: "Audio",
  social: "Social",
  debug: "Debug",
};

const FOCUS_RING =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

function Kbd(props: { children: JSX.Element; class?: string }) {
  return (
    <kbd
      class={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-background px-1 font-mono text-[11px] leading-none text-muted-foreground",
        props.class,
      )}
    >
      {props.children}
    </kbd>
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

export function QuickPalette(props: QuickPaletteProps): JSX.Element {
  const commands = () => props.commands ?? DEFAULT_QUICK_COMMANDS;
  const [state, setState] = createSignal(
    createInitialPaletteState({ open: props.initialOpen, pinnedIds: props.initialPinnedIds }),
  );
  let inputRef: HTMLInputElement | undefined;
  let listRef: HTMLDivElement | undefined;
  const listId = "quick-palette-list";
  const optionId = (cmd: QuickCommand) => `quick-palette-option-${cmd.id}`;

  const visible = createMemo(() => filterCommands(commands(), state()));
  const counts = createMemo(() => countByCategory(commands(), state()));
  const pinnedSet = createMemo(() => new Set(state().pinnedIds));
  const activeCommand = () => visible()[state().activeIndex];

  // Keep activeIndex on an enabled row whenever the visible list changes.
  createEffect(() => {
    const list = visible();
    const s = state();
    const current = list[s.activeIndex];
    if (current && !current.disabled) return;
    const next = moveSelection({ ...s, activeIndex: -1 }, 1, list);
    if (next.activeIndex !== s.activeIndex) setState(next);
  });

  // Scroll active row into view.
  createEffect(() => {
    const cmd = activeCommand();
    if (!cmd || !state().open) return;
    queueMicrotask(() => {
      listRef?.querySelector(`#${CSS.escape(optionId(cmd))}`)?.scrollIntoView({ block: "nearest" });
    });
  });

  const open = (value: boolean) => setState((s) => setOpen(s, value));

  const execute = (cmd: QuickCommand | undefined) => {
    if (!cmd || cmd.disabled) return;
    setState((s) => recordExecution(s, cmd.id));
    props.onExecute?.(cmd);
  };

  const resetFilters = () => {
    setState((s) => setCategory(setQuery(s, ""), "all"));
    inputRef?.focus();
  };

  onMount(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open(!state().open);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    onCleanup(() => window.removeEventListener("keydown", onGlobalKey));
  });

  const onPaletteKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        setState((s) => moveSelection(s, e.key === "ArrowDown" ? 1 : -1, visible()));
        return;
      }
      case "Enter": {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        execute(activeCommand());
        return;
      }
      case "Escape": {
        e.preventDefault();
        open(false);
        return;
      }
      case "p":
      case "P": {
        if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
        const cmd = activeCommand();
        if (!cmd) return;
        e.preventDefault();
        setState((s) => togglePin(s, cmd.id));
        return;
      }
    }
  };

  return (
    <>
      <button
        type="button"
        data-surface="hud"
        aria-label="Open command palette (Command K)"
        aria-haspopup="dialog"
        aria-expanded={state().open}
        onClick={() => open(true)}
        class={cn(
          "inline-flex h-8 items-center gap-2 rounded-base border border-border bg-card pr-1.5 pl-2.5 font-sans text-sm text-card-foreground shadow-none transition-[background-color,border-color,color] duration-(--duration-fast) ease-(--ease-out) hover:bg-surface-hover active:bg-surface-pressed motion-reduce:transition-none",
          FOCUS_RING,
        )}
      >
        <SearchIcon class="size-3.5 text-muted-foreground" aria-hidden="true" />
        <span>Commands</span>
        <Kbd>⌘K</Kbd>
      </button>

      <Dialog open={state().open} onOpenChange={(value) => open(value)}>
        <DialogOverlay />
        <DialogContent
          surface="hud"
          data-surface="hud"
          initialFocus={() => inputRef}
          onKeyDown={onPaletteKeyDown}
          class="top-[12vh] max-w-xl translate-y-0 gap-0 overflow-hidden p-0 font-sans motion-reduce:animate-none"
        >
          <DialogTitle class="sr-only">Command palette</DialogTitle>
          <DialogDescription class="sr-only">
            Search commands. Use arrow keys to navigate, Enter to run, P to pin, Escape to close.
          </DialogDescription>

          {/* Search */}
          <div class="relative flex items-center gap-2 border-b border-border p-3">
            <SearchIcon
              class="pointer-events-none absolute left-5.5 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={activeCommand() ? optionId(activeCommand()!) : undefined}
              aria-autocomplete="list"
              aria-label="Search commands"
              placeholder="Search commands…"
              autocomplete="off"
              spellcheck={false}
              value={state().query}
              onInput={(e) => setState((s) => setQuery(s, e.currentTarget.value))}
              class="pr-9 pl-8"
            />
            <Show when={state().query.length > 0}>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Clear search"
                class="absolute right-4.5"
                onClick={() => {
                  setState((s) => setQuery(s, ""));
                  inputRef?.focus();
                }}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </Show>
          </div>

          {/* Category tabs */}
          <div
            role="tablist"
            aria-label="Command categories"
            class="flex gap-1 overflow-x-auto border-b border-border px-3 py-2"
          >
            <For each={PALETTE_CATEGORIES}>
              {(category) => {
                const selected = () => state().category === category;
                return (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selected()}
                    aria-controls={listId}
                    tabIndex={selected() ? 0 : -1}
                    onClick={() => setState((s) => setCategory(s, category))}
                    class={cn(
                      "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-base px-2 text-xs font-medium text-muted-foreground transition-[background-color,color] duration-(--duration-fast) ease-(--ease-out) hover:bg-surface-hover hover:text-foreground motion-reduce:transition-none",
                      "aria-selected:bg-surface-pressed aria-selected:text-foreground",
                      FOCUS_RING,
                    )}
                  >
                    <Show when={category === "pinned"}>
                      <PinIcon class="size-3" aria-hidden="true" />
                    </Show>
                    {CATEGORY_LABEL[category]}
                    <Badge
                      variant={selected() ? "secondary" : "outline"}
                      class="h-4.5 min-w-4.5 px-1 font-mono text-[10px]"
                    >
                      {counts()[category]}
                    </Badge>
                  </button>
                );
              }}
            </For>
          </div>

          {/* List / empty */}
          <div
            ref={listRef}
            class="max-h-[min(360px,50vh)] overflow-y-auto overscroll-contain p-1.5"
          >
            <Show
              when={visible().length > 0}
              fallback={
                <div
                  class="flex flex-col items-center gap-3 px-6 py-10 text-center"
                  data-testid="quick-palette-empty"
                >
                  <Show
                    when={state().category === "pinned" && state().query.trim() === ""}
                    fallback={
                      <>
                        <p class="text-sm text-foreground">
                          No commands match <span class="font-mono">“{state().query.trim()}”</span>
                          <Show when={state().category !== "all"}>
                            {" "}
                            in {CATEGORY_LABEL[state().category]}
                          </Show>
                        </p>
                        <p class="text-xs text-muted-foreground">
                          Try a shorter search or another category.
                        </p>
                      </>
                    }
                  >
                    <p class="text-sm text-foreground">Nothing pinned yet</p>
                    <p class="text-xs text-muted-foreground">
                      Press <Kbd>P</Kbd> on a row or use its pin button to keep it at the top.
                    </p>
                  </Show>
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                </div>
              }
            >
              <div id={listId} role="listbox" aria-label="Commands">
                <For each={visible()}>
                  {(cmd, index) => {
                    const isActive = () => state().activeIndex === index();
                    const isPinned = () => pinnedSet().has(cmd.id);
                    const startsUnpinned = () => {
                      const i = index();
                      return i > 0 && !isPinned() && pinnedSet().has(visible()[i - 1]!.id);
                    };
                    return (
                      <>
                        <Show when={index() === 0 && isPinned()}>
                          <div
                            class="px-2 pt-1 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
                            aria-hidden="true"
                          >
                            Pinned
                          </div>
                        </Show>
                        <Show when={startsUnpinned()}>
                          <div class="mx-2 my-1 border-t border-border" aria-hidden="true" />
                        </Show>
                        <div
                          id={optionId(cmd)}
                          role="option"
                          aria-selected={isActive()}
                          aria-disabled={cmd.disabled ? "true" : undefined}
                          data-pinned={isPinned() ? "" : undefined}
                          onPointerMove={() => {
                            if (!cmd.disabled && !isActive())
                              setState((s) => ({ ...s, activeIndex: index() }));
                          }}
                          onClick={() => execute(cmd)}
                          class={cn(
                            "group/row relative flex min-h-11 cursor-pointer items-center gap-3 rounded-base px-2 py-1.5 transition-[background-color] duration-(--duration-fast) ease-(--ease-out) motion-reduce:transition-none",
                            "aria-selected:bg-surface-hover",
                            "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
                          )}
                        >
                          <span
                            class={cn(
                              "absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-transparent",
                              isActive() && "bg-ring",
                            )}
                            aria-hidden="true"
                          />
                          <div class="flex min-w-0 flex-1 flex-col">
                            <span class="truncate text-sm text-foreground">{cmd.label}</span>
                            <Show when={cmd.description}>
                              <span class="truncate text-xs text-muted-foreground">
                                {cmd.description}
                              </span>
                            </Show>
                          </div>
                          <Show when={cmd.shortcut}>
                            <Kbd class="shrink-0">{cmd.shortcut}</Kbd>
                          </Show>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={isPinned() ? `Unpin ${cmd.label}` : `Pin ${cmd.label}`}
                            aria-pressed={isPinned()}
                            tabIndex={-1}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setState((s) => togglePin(s, cmd.id));
                            }}
                            class={cn(
                              "shrink-0 text-muted-foreground hover:text-foreground",
                              !isPinned() &&
                                "opacity-0 group-hover/row:opacity-100 group-aria-selected/row:opacity-100 focus-visible:opacity-100",
                              isPinned() && "text-status-warning",
                            )}
                          >
                            <PinIcon class={cn(isPinned() && "fill-current")} aria-hidden="true" />
                          </Button>
                        </div>
                      </>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>

          {/* Footer legend */}
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border bg-background/40 px-3 py-2 text-[11px] text-muted-foreground">
            <span class="inline-flex items-center gap-1">
              <Kbd>↑↓</Kbd> Navigate
            </span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1">
              <Kbd>↵</Kbd> Run
            </span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1">
              <Kbd>P</Kbd> Pin
            </span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1">
              <Kbd>Esc</Kbd> Close
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
