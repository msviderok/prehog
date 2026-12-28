/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, onCleanup, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/solid/slider";
import { arithmetic } from "../../logic/arithmetic";
import { onCancel } from "./gesture";

export type NumericProps = {
  label: string;
  /** What stands in front of the number. The label if there is none. */
  prefix?: JSX.Element;
  min: number;
  max: number;
  value: number | "";
  /** One arrow press, and one pixel of dragging the label. Shift is ten of them, Option a tenth. */
  step?: number;
  digits?: number;
  unit?: string;
  placeholder?: string;
  /** Double-click on the label goes back to it. */
  reset?: number;
  disabled?: boolean;
  change?: (v: number) => void;
  commit: (v: number) => void;
  cancel?: () => void;
  clear?: () => void;
  showLabel?: boolean;
};
const times = (e: { shiftKey: boolean; altKey: boolean }) => (e.shiftKey ? 10 : e.altKey ? 0.1 : 1);
const changed = (p: { reset?: number; value: number | "" }) =>
  p.reset !== undefined && p.value !== "" && Math.abs(p.value - p.reset) > 1e-4;
/** Arrow presses this close together are one change to undo. */
const burst = 450;

function ScrubLabel(p: NumericProps) {
  let controller: AbortController | undefined;
  const [preview, setPreview] = createSignal<number | null>(null);
  onCleanup(() => controller?.abort());
  function start(e: PointerEvent) {
    if (e.button !== 0 || controller || p.disabled) return;
    e.preventDefault();
    const base = p.value || 0;
    const stop = new AbortController();
    controller = stop;
    const options = { capture: true, signal: stop.signal };
    let latest: number | null = null;
    let last = e.clientX;
    let total = 0;
    function finish(commit = false) {
      stop.abort();
      controller = undefined;
      setPreview(null);
      if (latest === null) return;
      if (commit && (latest !== p.value || p.change)) p.commit(latest);
      else if (p.cancel) p.cancel();
      else p.change?.(base);
    }
    window.addEventListener(
      "pointermove",
      (ev) => {
        if (ev.pointerId !== e.pointerId || ev.clientX === last) return;
        total += (ev.clientX - last) * times(ev);
        last = ev.clientX;
        latest = Math.max(p.min, Math.min(p.max, base + total * (p.step ?? 1)));
        setPreview(latest);
        p.change?.(latest);
      },
      options,
    );
    window.addEventListener(
      "pointerup",
      (ev) => {
        if (ev.pointerId === e.pointerId) finish(true);
      },
      options,
    );
    onCancel(e, stop.signal, () => finish());
  }
  return (
    <span
      class="sl-label"
      data-adjusting={preview() !== null ? "true" : undefined}
      title={
        "Drag to adjust " +
        p.label +
        (p.reset === undefined
          ? ""
          : " · Double-click for " + Number(p.reset.toFixed(3)) + (p.unit ?? ""))
      }
      onPointerDown={start}
      onDblClick={() => {
        if (changed(p)) p.commit(p.reset!);
      }}
    >
      {preview() !== null && !p.change ? Number(preview()!.toFixed(3)) : (p.prefix ?? p.label)}
    </span>
  );
}
export function NumericInput(p: NumericProps) {
  let input!: HTMLInputElement;
  let cancelled = false;
  let shown = "";
  let pending: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const display = (value: number | "") =>
    value === "" ? "" : String(Number(value.toFixed(p.digits ?? 3)));
  const limit = (n: number) => Math.max(p.min, Math.min(p.max, n));
  function settle() {
    clearTimeout(timer);
    if (pending === undefined) return;
    const next = pending;
    pending = undefined;
    p.commit(next);
  }
  onCleanup(() => clearTimeout(timer));
  function step(e: KeyboardEvent) {
    e.preventDefault();
    const by = (p.step ?? 1) * times(e) * (e.key === "ArrowUp" ? 1 : -1);
    const from = pending ?? arithmetic(input.value) ?? (p.value || 0);
    const next = limit(Number((from + by).toFixed(6)));
    pending = next;
    p.change?.(next);
    shown = input.value = display(next);
    clearTimeout(timer);
    timer = setTimeout(settle, burst);
  }
  return (
    <>
      {p.showLabel && <ScrubLabel {...p} />}
      <span class="num-box" data-unit={p.unit ? "" : undefined}>
        <input
          class="num"
          ref={(node) => (input = node)}
          aria-label={p.label + " value"}
          placeholder={p.placeholder ?? "Mixed"}
          maxlength={96}
          disabled={p.disabled}
          value={display(p.value)}
          onPointerDown={(e) => {
            // The first click selects everything, so typing replaces it. The second one places the caret.
            if ((input.getRootNode() as ShadowRoot).activeElement === input || e.button !== 0)
              return;
            e.preventDefault();
            input.focus();
          }}
          onFocus={() => {
            cancelled = false;
            shown = input.value;
            input.select();
          }}
          onBlur={() => {
            const text = input.value;
            if (!cancelled && pending !== undefined && text === shown) return settle();
            clearTimeout(timer);
            const stepped = pending !== undefined;
            pending = undefined;
            const n = arithmetic(text);
            input.value = display(p.value);
            if (cancelled) {
              if (stepped) p.cancel?.();
              return;
            }
            if (text === shown) return;
            if (!text.trim() && p.clear) return p.clear();
            if (n !== undefined && limit(n) !== p.value) p.commit(limit(n));
          }}
          onKeyDown={(e) => {
            if (e.isComposing) return;
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              cancelled = e.key === "Escape";
              input.blur();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") step(e);
          }}
        />
        <Show when={p.unit && p.value !== ""}>
          <span class="num-unit">{p.unit}</span>
        </Show>
      </span>
    </>
  );
}
/** A number in a grid of numbers: its name inside the box, dragged to adjust. */
export function NumberField(
  p: NumericProps & {
    /** Without a ground, for the end of a row. */
    quiet?: boolean;
  },
) {
  return (
    <div
      class="nf"
      data-quiet={p.quiet ? "" : undefined}
      data-changed={changed(p) ? "" : undefined}
      data-disabled={p.disabled ? "" : undefined}
    >
      <ScrubLabel {...p} />
      <NumericInput {...p} />
    </div>
  );
}
export function Adjustment(p: {
  cancel?: () => void;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  digits?: number;
  reset?: number;
  value: number;
  change: (v: number) => void;
  commit: (v: number) => void;
}) {
  let stop: AbortController | undefined;
  let cancelled = false;
  onCleanup(() => stop?.abort());
  function begin(event: PointerEvent) {
    if (event.button !== 0 || !(event.target as Element).closest(".track")) return;
    stop?.abort();
    stop = new AbortController();
    cancelled = false;
    const options = { capture: true, signal: stop.signal };
    const base = p.value;
    const cancel = () => {
      cancelled = true;
      stop?.abort();
      if (p.cancel) p.cancel();
      else p.change(base);
    };
    onCancel(event, stop.signal, cancel);
    window.addEventListener(
      "pointerup",
      (ev) => {
        if (ev.pointerId === event.pointerId) stop?.abort();
      },
      options,
    );
  }
  function clamp(v: number) {
    const decimals = String(p.step).split(".")[1]?.length ?? 0;
    const rounded = Number((Math.round(v / p.step) * p.step).toFixed(decimals));
    return Math.min(p.max, Math.max(p.min, rounded));
  }
  return (
    <div
      class="sl"
      data-changed={changed(p) ? "" : undefined}
      ref={(node) => {
        node.addEventListener("pointerdown", begin, true);
        node.addEventListener("keydown", () => (cancelled = false), true);
      }}
    >
      <ScrubLabel {...p} />
      <Slider<number>
        min={p.min}
        max={p.max}
        step={p.step}
        value={p.value}
        onValueChange={(v) => {
          if (!cancelled) p.change(clamp(v));
        }}
        onValueCommit={(v) => {
          if (!cancelled) p.commit(clamp(v));
        }}
      >
        <SliderControl class="track">
          <SliderTrack>
            <SliderIndicator class="fill" />
            <SliderThumb class="thumb" aria-label={p.label} />
          </SliderTrack>
        </SliderControl>
      </Slider>
      <NumericInput {...p} />
    </div>
  );
}
