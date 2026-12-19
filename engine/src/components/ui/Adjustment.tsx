/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, onCleanup } from "solid-js";
import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/solid/slider";
import { arithmetic } from "../../logic/arithmetic";
import { onCancel } from "./gesture";
type NumericProps = {
  label: string;
  min: number;
  max: number;
  value: number | "";
  commit: (v: number) => void;
  unit?: string;
  placeholder?: string;
  clear?: () => void;
  showLabel?: boolean;
  step?: number;
  change?: (v: number) => void;
  cancel?: () => void;
};
function ScrubLabel(p: NumericProps) {
  let controller: AbortController | undefined;
  const [preview, setPreview] = createSignal<number | null>(null);
  onCleanup(() => controller?.abort());
  function start(e: PointerEvent) {
    if (e.button !== 0 || controller) return;
    e.preventDefault();
    const base = p.value || 0,
      step = p.step ?? 1;
    const stop = new AbortController();
    controller = stop;
    const options = { capture: true, signal: stop.signal };
    function finish(commit = false) {
      stop.abort();
      controller = undefined;
      const v = preview();
      setPreview(null);
      if (v === null) return;
      if (commit && (v !== p.value || p.change)) p.commit(v);
      else if (p.cancel) p.cancel();
      else p.change?.(base);
    }
    window.addEventListener(
      "pointermove",
      (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const dx = ev.clientX - e.clientX;
        if (!dx && preview() === null) return;
        const v = Math.max(p.min, Math.min(p.max, base + dx * step));
        setPreview(v);
        p.change?.(v);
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
      title={"Drag to adjust " + p.label}
      onPointerDown={start}
    >
      {preview() !== null && !p.change ? Number(preview()!.toFixed(3)) : p.label}
    </span>
  );
}
export function NumericInput(p: NumericProps) {
  const [editing, setEditing] = createSignal(false);
  let cancelled = false;
  const display = (value: number | "") => (value === "" ? "" : String(Number(value.toFixed(3))));
  function limit(n: number) {
    return Math.max(p.min, Math.min(p.max, n));
  }
  return (
    <>
      {p.showLabel && <ScrubLabel {...p} />}
      <span style={{ position: "relative", display: "flex", "align-items": "center" }}>
        <input
          class="num"
          aria-label={p.label + " value"}
          placeholder={p.placeholder ?? "Mixed"}
          maxlength={96}
          value={editing() ? p.value : display(p.value)}
          style={{
            "padding-right": editing() ? "6px" : "calc(6px + " + (p.unit?.length ?? 0) + "ch)",
          }}
          onFocus={() => {
            cancelled = false;
            setEditing(true);
          }}
          onBlur={(e) => {
            setEditing(false);
            const input = e.currentTarget,
              n = arithmetic(input.value);
            const empty = !input.value.trim();
            input.value = display(p.value);
            if (!cancelled && empty && p.clear) {
              p.clear();
              return;
            }
            if (!cancelled && n !== undefined && n !== p.value && limit(n) !== p.value) {
              p.commit(limit(n));
            }
          }}
          onKeyDown={(e) => {
            if (e.isComposing) return;
            const input = e.currentTarget;
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              cancelled = e.key === "Escape";
              input.blur();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const n = arithmetic(input.value) ?? (p.value || 0);
              input.value = String(
                limit(n + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1)),
              );
            }
          }}
        />
        {!editing() && p.unit && (
          <span style={{ position: "absolute", right: "6px", "pointer-events": "none" }}>
            {p.unit}
          </span>
        )}
      </span>
    </>
  );
}
export function Adjustment(p: {
  cancel?: () => void;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  reset: number;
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
    const cancel = () => {
      cancelled = true;
      stop?.abort();
      if (p.cancel) p.cancel();
      else p.change(base);
    };
    const base = p.value;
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
      ref={(node) => {
        node.addEventListener("pointerdown", begin, true);
        node.addEventListener(
          "keydown",
          () => {
            cancelled = false;
          },
          true,
        );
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
        <SliderControl
          class="track"
          title="Double-click to reset"
          onDblClick={() => p.commit(clamp(p.reset))}
        >
          <SliderTrack>
            <SliderIndicator class="fill" />
            <SliderThumb class="thumb" aria-label={p.label} />
          </SliderTrack>
        </SliderControl>
      </Slider>
      <NumericInput
        label={p.label}
        min={p.min}
        max={p.max}
        value={p.value}
        unit={p.unit}
        commit={p.commit}
      />
    </div>
  );
}
