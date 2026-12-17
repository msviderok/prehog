import {
  createSignal,
  createMemo,
  createEffect,
  onMount,
  onCleanup,
  Show,
  For,
  type JSX,
} from "solid-js";
import { Dynamic } from "solid-js/web";
import {
  MapIcon,
  Volume2Icon,
  UsersIcon,
  BugIcon,
  SearchIcon,
  XIcon,
  PinIcon,
  PinOffIcon,
  SearchXIcon,
} from "lucide-solid";
import { cn } from "cn";
import { Dialog, DialogOverlay, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  type QuickCommand,
  type PaletteCategory,
  type PaletteState,
  createInitialPaletteState,
  filterCommands,
  setOpen,
  setQuery,
  setCategory,
  moveSelection,
  togglePin,
  recordExecution,
} from "./state";

export interface QuickPaletteProps {
  commands?: readonly QuickCommand[];
  initialOpen?: boolean;
  initialPinnedIds?: readonly string[];
  onExecute?: (command: QuickCommand) => void;
}
export const DEFAULT_QUICK_COMMANDS: readonly QuickCommand[] = [
  {
    id: "scene.recenter-camera",
    label: "Recenter camera",
    category: "scene",
    shortcut: "C",
    description: "Snap the view back to your hedgehog",
    keywords: ["camera", "focus", "center", "follow"],
  },
  {
    id: "scene.toggle-markers",
    label: "Toggle exhibit markers",
    category: "scene",
    shortcut: "G",
    description: "Show or hide pip markers over exhibits",
    keywords: ["pips", "labels", "hints", "exhibits"],
  },
  {
    id: "scene.open-floor-map",
    label: "Open floor map",
    category: "scene",
    shortcut: "M",
    description: "Jump between halls of the career tour",
    keywords: ["map", "navigate", "hall", "travel", "teleport"],
  },
  {
    id: "audio.toggle-mute",
    label: "Mute all sound",
    category: "audio",
    shortcut: "⇧ M",
    description: "Silence music, UI clicks and voice",
    keywords: ["sound", "volume", "silence", "mute"],
  },
  {
    id: "audio.toggle-music",
    label: "Toggle ambient music",
    category: "audio",
    shortcut: "⇧ B",
    description: "Start or stop the hall soundtrack",
    keywords: ["music", "soundtrack", "bgm"],
  },
  {
    id: "social.open-chat",
    label: "Open chat",
    category: "social",
    shortcut: "T",
    description: "Talk with visitors in this hall",
    keywords: ["chat", "message", "talk"],
  },
  {
    id: "social.toggle-mic",
    label: "Toggle microphone",
    category: "social",
    shortcut: "⇧ V",
    description: "Join or leave proximity voice",
    keywords: ["voice", "rtc", "mic", "push to talk"],
  },
  {
    id: "debug.toggle-hitboxes",
    label: "Show hitboxes",
    category: "debug",
    shortcut: "⇧ H",
    description: "Outline collision boxes in the scene",
    keywords: ["collision", "bounds", "hitbox"],
  },
  {
    id: "debug.toggle-fps",
    label: "Toggle FPS overlay",
    category: "debug",
    shortcut: "⇧ F",
    description: "Frame timing readout in the corner",
    keywords: ["performance", "perf", "frames", "fps"],
  },
  {
    id: "debug.publish-floor",
    label: "Publish floor version",
    category: "debug",
    shortcut: "⇧ P",
    description: "Requires editor access",
    keywords: ["publish", "release", "version", "editor"],
    disabled: true,
  },
];

const CATEGORY_ICON = { scene: MapIcon, audio: Volume2Icon, social: UsersIcon, debug: BugIcon };
const CATEGORIES = [
  { value: "all", label: "All" },
  { value: "pinned", label: "Pinned" },
  { value: "scene", label: "Scene" },
  { value: "audio", label: "Audio" },
  { value: "social", label: "Social" },
  { value: "debug", label: "Debug" },
] as const;

function Kbd(props: { children: JSX.Element; class?: string }) {
  return (
    <kbd
      data-slot="kbd"
      class={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-background px-1.5 font-mono text-xs leading-none text-muted-foreground",
        props.class,
      )}
    >
      {props.children}
    </kbd>
  );
}

export function QuickPalette(props: QuickPaletteProps): JSX.Element {
  const commands = () => props.commands ?? DEFAULT_QUICK_COMMANDS;
  const [state, setState] = createSignal<PaletteState>(
    createInitialPaletteState({ open: props.initialOpen, pinnedIds: props.initialPinnedIds }),
  );
  const visible = createMemo(() => filterCommands(commands(), state()));
  const activeCommand = () => visible()[state().activeIndex]; // may be undefined
  const optionId = (id: string) => `quick-palette-option-${id}`;
  let triggerRef: HTMLButtonElement | undefined;
  let inputRef: HTMLInputElement | undefined;

  const isPinned = (cmd: QuickCommand) => state().pinnedIds.includes(cmd.id);
  const pinnedCount = createMemo(() => visible().filter(isPinned).length);
  const showGroups = () => state().category !== "pinned" && pinnedCount() > 0;
  const searching = () => state().query.trim() !== "";

  function execute(cmd: QuickCommand | undefined) {
    if (!cmd || cmd.disabled) return;
    props.onExecute?.(cmd);
    setState((s) => recordExecution(s, cmd.id));
  }
  function resetFilters() {
    setState((s) => setCategory(setQuery(s, ""), "all"));
    inputRef?.focus();
  }
  onMount(() => {
    function toggle(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setState((s) => setOpen(s, !s.open));
      }
    }
    window.addEventListener("keydown", toggle);
    onCleanup(() => window.removeEventListener("keydown", toggle));
  });
  createEffect(() => {
    const c = activeCommand();
    if (state().open && c)
      document.getElementById(optionId(c.id))?.scrollIntoView?.({ block: "nearest" });
  });
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setState((s) => moveSelection(s, e.key === "ArrowDown" ? 1 : -1, visible()));
    } else if (e.key === "Enter") {
      if ((e.target as HTMLElement).closest('button,[role="tab"]')) return;
      e.preventDefault();
      execute(activeCommand());
    } else if (
      (e.key === "p" || e.key === "P") &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      e.target !== inputRef
    ) {
      const c = activeCommand();
      if (c) {
        e.preventDefault();
        setState((s) => togglePin(s, c.id));
      }
    }
  }
  return (
    <>
      <Button
        ref={triggerRef}
        variant="outline"
        size="sm"
        data-surface="hud"
        data-slot="quick-palette-trigger"
        class="gap-2 rounded-full pr-1.5 pl-2.5"
        aria-label="Open command palette (⌘K)"
        aria-haspopup="dialog"
        aria-expanded={state().open}
        onClick={() => setState((s) => setOpen(s, !s.open))}
      >
        <SearchIcon class="size-3.5 text-muted-foreground" aria-hidden="true" />
        <span>Commands</span>
        <Kbd>⌘K</Kbd>
      </Button>

      <Dialog
        open={state().open}
        onOpenChange={(open) => setState((s) => setOpen(s, open))}
        surface="hud"
      >
        <DialogOverlay />
        <DialogContent
          surface="hud"
          initialFocus={() => inputRef}
          finalFocus={triggerRef}
          onKeyDown={onKeyDown}
          class="top-[15vh] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
        >
          <DialogTitle class="sr-only">Command palette</DialogTitle>
          <div class="px-3 pt-3 pb-2">
            <div class="relative">
              <SearchIcon
                aria-hidden="true"
                class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-label="Search commands"
                aria-expanded="true"
                aria-controls="quick-palette-listbox"
                aria-autocomplete="list"
                aria-activedescendant={activeCommand() ? optionId(activeCommand()!.id) : undefined}
                placeholder="Search commands…"
                autocomplete="off"
                spellcheck={false}
                value={state().query}
                onInput={(e) => setState((s) => setQuery(s, e.currentTarget.value))}
                class="h-10 px-9 text-sm"
              />
              <Show when={state().query.length > 0}>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Clear search"
                  class="absolute top-1/2 right-2 -translate-y-1/2"
                  onClick={() => {
                    setState((s) => setQuery(s, ""));
                    inputRef?.focus();
                  }}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </Show>
            </div>
          </div>
          <Tabs
            variant="line"
            value={state().category}
            onValueChange={(v) => setState((s) => setCategory(s, v as PaletteCategory))}
            class="size-auto gap-0"
          >
            <TabsList
              aria-label="Filter by category"
              class="overflow-x-auto px-2 [scrollbar-width:none]"
            >
              <For each={CATEGORIES}>
                {(tab) => (
                  <TabsTrigger value={tab.value} class="gap-1.5 px-2.5 text-xs">
                    {tab.label}
                    <Badge variant="outline" class="h-4.5 min-w-4.5 px-1.5 font-mono tabular-nums">
                      {filterCommands(commands(), { ...state(), category: tab.value }).length}
                    </Badge>
                  </TabsTrigger>
                )}
              </For>
            </TabsList>
          </Tabs>
          <Show
            when={visible().length > 0}
            fallback={
              <div
                role="status"
                data-slot="quick-palette-empty"
                class="flex flex-col items-center gap-2 px-6 py-10 text-center"
              >
                <Dynamic
                  component={searching() ? SearchXIcon : PinOffIcon}
                  class="size-6 text-muted-foreground"
                  aria-hidden="true"
                />
                <p class="text-sm font-medium text-foreground">
                  {searching()
                    ? `No commands match “${state().query.trim()}”`
                    : "No pinned commands yet"}
                </p>
                <p class="mb-1 max-w-72 text-xs font-normal text-muted-foreground">
                  {searching()
                    ? "Try another word, or reset filters to see every command."
                    : "Use the pin on any command, or press P on the highlighted row."}
                </p>
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              </div>
            }
          >
            <div
              id="quick-palette-listbox"
              role="listbox"
              aria-label="Commands"
              tabIndex={0}
              aria-activedescendant={activeCommand() ? optionId(activeCommand()!.id) : undefined}
              class="max-h-96 overflow-y-auto overscroll-contain p-1.5 outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <For each={visible()}>
                {(cmd, i) => (
                  <>
                    {/* group headers — only when state().category !== 'pinned' and pinnedCount() > 0 */}
                    <Show when={showGroups() && i() === 0 && isPinned(cmd)}>
                      <div
                        role="presentation"
                        class="flex items-center gap-1.5 px-2.5 pt-2 pb-1 font-mono text-xs tracking-wider text-muted-foreground uppercase"
                      >
                        <PinIcon class="size-3" aria-hidden="true" />
                        Pinned
                      </div>
                    </Show>
                    <Show when={showGroups() && i() === pinnedCount() && i() > 0}>
                      <div
                        role="presentation"
                        class="px-2.5 pt-2 pb-1 font-mono text-xs tracking-wider text-muted-foreground uppercase"
                      >
                        Commands
                      </div>
                    </Show>
                    <div
                      id={optionId(cmd.id)}
                      role="option"
                      data-slot="quick-palette-option"
                      aria-selected={state().activeIndex === i()}
                      aria-disabled={cmd.disabled ? "true" : undefined}
                      class="group/row flex h-11 cursor-pointer items-center gap-3 rounded-base border-l-2 border-transparent px-2 text-sm transition-[background-color,border-color] duration-(--duration-fast) ease-out aria-selected:border-ring aria-selected:bg-surface-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-50 motion-reduce:transition-none"
                      onPointerMove={() => {
                        if (!cmd.disabled && state().activeIndex !== i())
                          setState((s) => ({ ...s, activeIndex: i() }));
                      }}
                      onClick={() => execute(cmd)}
                    >
                      <span class="grid size-7 shrink-0 place-items-center rounded-sm border border-border bg-background text-muted-foreground">
                        <Dynamic
                          component={CATEGORY_ICON[cmd.category]}
                          class="size-3.5"
                          aria-hidden="true"
                        />
                      </span>
                      <span class="flex min-w-0 flex-1 flex-col">
                        <span class="truncate leading-tight font-medium text-foreground">
                          {cmd.label}
                        </span>
                        <Show when={cmd.description}>
                          <span class="truncate text-xs font-normal text-muted-foreground">
                            {cmd.description}
                          </span>
                        </Show>
                      </span>
                      <Show when={cmd.shortcut}>
                        <span class="hidden shrink-0 gap-1 sm:flex">
                          <For each={cmd.shortcut!.split(" ")}>{(k) => <Kbd>{k}</Kbd>}</For>
                        </span>
                      </Show>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        tabIndex={-1}
                        aria-pressed={isPinned(cmd)}
                        aria-label={`${isPinned(cmd) ? "Unpin" : "Pin"} ${cmd.label}`}
                        data-slot="quick-palette-pin"
                        class="text-muted-foreground opacity-0 group-hover/row:opacity-100 group-aria-selected/row:opacity-100 focus-visible:opacity-100 aria-pressed:text-status-warning aria-pressed:opacity-100 aria-pressed:[&_svg]:fill-current"
                        onClick={(e) => {
                          e.stopPropagation();
                          setState((s) => togglePin(s, cmd.id));
                        }}
                      >
                        <PinIcon />
                      </Button>
                    </div>
                  </>
                )}
              </For>
            </div>
          </Show>
          <div class="flex items-center justify-between gap-3 border-t border-border px-3 py-2 text-xs text-muted-foreground">
            <span data-slot="quick-palette-legend" class="flex flex-wrap items-center gap-1">
              <Kbd class="h-4.5 min-w-4.5 px-1">↑↓</Kbd>
              {" Navigate · "}
              <Kbd class="h-4.5 min-w-4.5 px-1">↵</Kbd>
              {" Run · "}
              <Kbd class="h-4.5 min-w-4.5 px-1">P</Kbd>
              {" Pin · "}
              <Kbd class="h-4.5 min-w-4.5 px-1">Esc</Kbd>
              {" Close"}
            </span>
            <span class="hidden font-mono whitespace-nowrap tabular-nums sm:inline">
              {visible().length} / {commands().length}
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
