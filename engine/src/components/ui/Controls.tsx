/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import {
  Show,
  createEffect,
  untrack,
  onCleanup,
  createContext,
  useContext,
  For,
  createSignal,
  type ParentProps,
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { createElement, ChevronDown, type IconNode } from "lucide";
import { Tooltip, TooltipTrigger, TooltipContent } from "@ui-sdk/solid/tooltip";
import {
  Select as Root,
  SelectTrigger,
  SelectContent,
  SelectList,
  SelectItem,
  SelectItemText,
} from "@ui-sdk/solid/select";
import { SegmentedControl } from "@ui-sdk/solid/segmented-control";
import { Button } from "./Button";
import { Checkbox } from "./Checkbox";
import type { ButtonProps } from "@ui-sdk/solid/button";
export { ScrollArea } from "@ui-sdk/solid/scroll-area";
export { Input } from "@ui-sdk/solid/input";
export const Layer = createContext<HTMLElement>();
export function icon(node: IconNode) {
  const svg = createElement(node);
  svg.setAttribute("aria-hidden", "true");
  return svg;
}
/** An icon that stays on or off. */
export function Toggle(props: {
  tip: string;
  hint?: string;
  on: boolean;
  change: (on: boolean) => void;
  class?: string;
  side?: "top" | "left";
  children: JSX.Element;
}) {
  return (
    <Action
      side={props.side}
      class={"button tgl " + (props.class ?? "")}
      tip={props.tip}
      hint={props.hint}
      aria-pressed={props.on ? "true" : "false"}
      onClick={() => props.change(!props.on)}
    >
      {props.children}
    </Action>
  );
}
export type MenuEntry =
  | { heading: string }
  | "line"
  | {
      label: string;
      hint?: string;
      icon?: IconNode;
      checked?: boolean;
      disabled?: boolean;
      danger?: boolean;
      enter?: () => void;
      run: (event: MouseEvent) => void;
    };
/** Opens at the pointer. Arrow keys move, Enter runs, Escape or a click outside closes. */
export function ContextMenu(props: {
  at: { x: number; y: number } | null;
  label: string;
  entries: readonly MenuEntry[];
  close: () => void;
}) {
  let panel!: HTMLDivElement;
  createEffect(
    () => props.at,
    (at) => {
      if (!at) {
        if (panel.matches(":popover-open")) panel.hidePopover();
        return;
      }
      panel.showPopover();
      const { offsetWidth: width, offsetHeight: height } = panel;
      panel.style.left = Math.max(4, Math.min(at.x, innerWidth - width - 4)) + "px";
      panel.style.top = Math.max(4, Math.min(at.y, innerHeight - height - 4)) + "px";
      const before = (panel.getRootNode() as ShadowRoot).activeElement as HTMLElement | null;
      panel.focus();
      const controller = new AbortController();
      const options = { capture: true, signal: controller.signal };
      document.addEventListener(
        "pointerdown",
        (event) => {
          if (!event.composedPath().includes(panel)) props.close();
        },
        options,
      );
      panel.addEventListener("dismiss", props.close, options);
      return () => {
        controller.abort();
        before?.focus({ preventScroll: true });
      };
    },
  );
  function key(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const items = [
      ...panel.querySelectorAll<HTMLElement>("[role=menuitem]:not([aria-disabled=true])"),
    ];
    const now = items.indexOf((panel.getRootNode() as ShadowRoot).activeElement as HTMLElement);
    items[
      now < 0 ? (step > 0 ? 0 : items.length - 1) : (now + step + items.length) % items.length
    ]?.focus();
  }
  return (
    <div
      ref={panel}
      class="ctx"
      popover="manual"
      role="menu"
      tabindex="-1"
      aria-label={props.label}
      onKeyDown={key}
      onContextMenu={(event) => event.preventDefault()}
    >
      <For each={props.entries}>
        {(entry) =>
          entry === "line" ? (
            <hr />
          ) : "heading" in entry ? (
            <h4>{entry.heading}</h4>
          ) : (
            <Button
              class="ctx-item"
              role="menuitem"
              data-danger={entry.danger ? "" : undefined}
              data-checked={entry.checked ? "" : undefined}
              disabled={entry.disabled}
              onPointerEnter={() => entry.enter?.()}
              onFocus={() => entry.enter?.()}
              onClick={(event: MouseEvent) => {
                props.close();
                entry.run(event);
              }}
            >
              <span class="ctx-icon">{entry.icon && icon(entry.icon)}</span>
              <span>{entry.label}</span>
              <Show when={entry.hint}>
                <kbd>{entry.hint}</kbd>
              </Show>
            </Button>
          )
        }
      </For>
    </div>
  );
}
let closed = -Infinity;
export function Action(
  props: ButtonProps & { tip: string; hint?: string; forceOpen?: boolean; side?: "top" | "left" },
) {
  const layer = useContext(Layer);
  const [instant, setInstant] = createSignal(false);
  const [open, setOpen] = createSignal(false);
  let timer: ReturnType<typeof setTimeout>;
  function hide() {
    clearTimeout(timer);
    if (untrack(open)) closed = performance.now();
    setOpen(false);
  }
  function show() {
    clearTimeout(timer);
    const fast = performance.now() - closed < 400;
    setInstant(fast);
    if (fast) setOpen(true);
    else timer = setTimeout(() => setOpen(true), 300);
  }
  onCleanup(() => clearTimeout(timer));
  return (
    <Tooltip
      container={layer}
      open={props.forceOpen || open()}
      delay={300}
      onOpenChange={(v) => {
        if (!v && !props.forceOpen) hide();
      }}
    >
      <TooltipTrigger
        render={(attrs) => (
          <Button
            {...attrs}
            {...props}
            // Both sides need the node: the tooltip to find its place, the caller for itself.
            ref={[attrs.ref, props.ref]}
            onPointerEnter={show}
            onPointerLeave={hide}
            onClick={(
              event: MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
            ) => {
              hide();
              (props.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
            }}
            onFocus={show}
            onBlur={hide}
            aria-label={props["aria-label"] ?? props.tip}
          />
        )}
      />
      <TooltipContent side={props.side} class="tip" data-anim={instant() ? undefined : ""}>
        {props.tip}
        {props.hint && <kbd>{props.hint}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}
export function Select(p: {
  label: string;
  value: string;
  items: readonly string[];
  name?: (v: string) => string;
  change: (v: string) => void;
}) {
  const layer = useContext(Layer);
  return (
    <Root<string>
      container={layer}
      value={p.value}
      onValueChange={(v) => {
        if (v) p.change(v);
      }}
    >
      <SelectTrigger class="select" aria-label={p.label}>
        <span>{p.name?.(p.value) ?? (p.value || p.label)}</span>
        {icon(ChevronDown)}
      </SelectTrigger>
      <SelectContent class="menu" style={{ "pointer-events": "auto" }}>
        <SelectList>
          <For each={p.items}>
            {(v) => (
              <SelectItem value={v}>
                <SelectItemText>{p.name?.(v) ?? v}</SelectItemText>
              </SelectItem>
            )}
          </For>
        </SelectList>
      </SelectContent>
    </Root>
  );
}
export function Segments(p: ParentProps<{ label: string; value: string }>) {
  return (
    <SegmentedControl class="seg" role="group" aria-label={p.label} value={p.value}>
      {p.children}
    </SegmentedControl>
  );
}
/** A choice in a list of choices, on or off. */
export function Check(p: {
  label: string;
  on: boolean;
  change: (on: boolean) => void;
  glyph?: string;
}) {
  return (
    <label class="lo-inline">
      <Checkbox checked={p.on} change={p.change} />
      {p.glyph && <span class={"lo-glyph " + p.glyph} />}
      {p.label}
    </label>
  );
}

export function AudioRange(p: {
  label: string;
  value: number;
  min: number;
  max: number;
  change: (n: number) => void;
}) {
  return (
    <label class="sfx-range">
      {p.label}
      <input
        type="range"
        min={p.min}
        max={p.max}
        step="5"
        value={p.value}
        onInput={(e) => p.change(e.currentTarget.valueAsNumber)}
      />
      <span>{p.value}%</span>
    </label>
  );
}

export function ThumbnailRange(p: { size: number; change: (size: number) => void }) {
  return (
    <input
      type="range"
      aria-label="Thumbnail size"
      min="40"
      max="128"
      value={p.size}
      onInput={(event) => p.change(event.currentTarget.valueAsNumber)}
    />
  );
}
