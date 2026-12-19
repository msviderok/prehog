/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import {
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
import { Collapsible } from "@ui-sdk/solid/collapsible";
import { SegmentedControl } from "@ui-sdk/solid/segmented-control";
import { Button } from "./Button";
import type { ButtonProps } from "@ui-sdk/solid/button";
export { ScrollArea } from "@ui-sdk/solid/scroll-area";
export { Input } from "@ui-sdk/solid/input";
export const Layer = createContext<HTMLElement>();
export function icon(node: IconNode) {
  const svg = createElement(node);
  svg.setAttribute("aria-hidden", "true");
  return svg;
}
let closed = -Infinity;
export function Action(props: ButtonProps & { tip: string; hint?: string }) {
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
      open={open()}
      delay={300}
      onOpenChange={(v) => {
        if (!v) hide();
      }}
    >
      <TooltipTrigger
        render={(attrs) => (
          <Button
            {...attrs}
            {...props}
            onPointerEnter={show}
            onPointerLeave={hide}
            onFocus={show}
            onBlur={hide}
            aria-label={props["aria-label"] ?? props.tip}
          />
        )}
      />
      <TooltipContent class="tip" data-anim={instant() ? undefined : ""}>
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
const key = "prehog.engine.sections.v1";
function sections(): Record<string, boolean> {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      data &&
      typeof data === "object" &&
      !Array.isArray(data) &&
      Object.values(data).every((v) => typeof v === "boolean")
    )
      return data;
  } catch {}
  return {};
}
export function Section(
  p: ParentProps<{ id: string; title: string; count?: number; action?: JSX.Element }>,
) {
  const [open, setOpen] = createSignal(sections()[p.id] ?? true);
  function toggle() {
    const next = !open();
    setOpen(next);
    localStorage.setItem(key, JSON.stringify({ ...sections(), [p.id]: next }));
  }
  return (
    <Collapsible open={open()} class={"sec " + p.id} data-open={String(open())}>
      <div class="sech">
        <Button class="sect" aria-expanded={open() ? "true" : "false"} onClick={toggle}>
          {icon(ChevronDown)}
          {p.title}
          {p.count !== undefined && <span class="badge">{p.count}</span>}
        </Button>
        {p.action}
      </div>
      <div class="secb">
        <div>
          <div class="secin">{p.children}</div>
        </div>
      </div>
    </Collapsible>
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
