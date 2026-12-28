/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, onCleanup } from "solid-js";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/solid/slider";
import { NumericInput } from "./Adjustment";
import { Button } from "./Button";
import { onCancel } from "./gesture";

/** Pixels a press may move and still be a click. */
const slop = 3;
/** How far from the end of the window a drag has to be at the end of the slider. */
const edge = 8;

/** A number as small as its text. Its slider stands up where it is pressed, and is there until the release. With Enter it stays until Escape. */
export function Fader(p: {
  label: string;
  /** What stands on it, where the label is too long. */
  mark?: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  value: number;
  /** Double-click or Alt-click goes back to it. */
  reset?: number;
  /** Only the number, for the end of a row. */
  quiet?: boolean;
  /** Added to the name for screen readers, when there are several. */
  of?: string;
  change: (value: number) => void;
}) {
  const [at, setAt] = createSignal<{ x: number; y: number } | null>(null);
  const [held, setHeld] = createSignal(false);
  let trigger!: HTMLElement;
  let panel!: HTMLDivElement;
  let press: AbortController | undefined;
  let dragged = false;
  onCleanup(() => press?.abort());

  const name = () => (p.of ? `${p.label} of ${p.of}` : p.label);
  const share = (value: number) => (value - p.min) / (p.max - p.min);
  const level = () => share(p.value);
  /** Where nothing is: in the middle, if it goes both ways. */
  const zero = () => share(Math.max(p.min, 0));
  const text = () => `${p.min < 0 && p.value > 0 ? "+" : ""}${p.value}${p.unit ?? ""}`;
  const limit = (value: number) =>
    Math.min(p.max, Math.max(p.min, Number((Math.round(value / p.step) * p.step).toFixed(6))));
  const track = () => panel.querySelector<HTMLElement>("[data-slot=slider-track]")!;
  const thumb = () => panel.querySelector<HTMLElement>("input[type=range]");
  const close = () => setAt(null);

  createEffect(at, (point) => {
    if (!point) return;
    const before = (panel.getRootNode() as ShadowRoot).activeElement as HTMLElement | null;
    panel.showPopover();
    // The thumb comes up under the pointer, unless the window ends there.
    const box = panel.getBoundingClientRect();
    const rail = track().getBoundingClientRect();
    const knob = rail.bottom - box.top - rail.height * level();
    const inside = (from: number, size: number, room: number) =>
      Math.max(4, Math.min(from, room - size - 4));
    panel.style.left = inside(point.x - box.width / 2, box.width, innerWidth) + "px";
    panel.style.top = inside(point.y - knob, box.height, innerHeight) + "px";
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    document.addEventListener(
      "pointerdown",
      (event) => {
        const path = event.composedPath();
        if (!path.includes(panel) && !path.includes(trigger)) close();
      },
      options,
    );
    panel.addEventListener("dismiss", close, options);
    return () => {
      controller.abort();
      if (panel.matches(":popover-open")) panel.hidePopover();
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  });

  function start(event: PointerEvent) {
    if (event.button !== 0 || press) return;
    event.preventDefault();
    dragged = false;
    if (event.altKey && p.reset !== undefined) return reset();
    const base = p.value;
    const gesture = new AbortController();
    press = gesture;
    const options = { capture: true, signal: gesture.signal };
    const stop = () => {
      gesture.abort();
      press = undefined;
      setHeld(false);
    };
    setHeld(true);
    setAt({ x: event.clientX, y: event.clientY });
    window.addEventListener(
      "pointermove",
      (move) => {
        if (move.pointerId !== event.pointerId) return;
        const up = event.clientY - move.clientY;
        if (!dragged && Math.abs(up) < slop) return;
        dragged = true;
        // Where the window ends before the slider does, what is left of it is the whole way there.
        const end = up > 0 ? p.max : p.min;
        const way = (track().offsetHeight * Math.abs(end - base)) / (p.max - p.min);
        const room = (up > 0 ? event.clientY : innerHeight - event.clientY) - edge;
        const next = limit(base + (Math.abs(up) / Math.max(1, Math.min(way, room))) * (end - base));
        if (next !== p.value) p.change(next);
      },
      options,
    );
    window.addEventListener(
      "pointerup",
      (release) => {
        if (release.pointerId !== event.pointerId) return;
        stop();
        close();
      },
      options,
    );
    onCancel(event, gesture.signal, () => {
      stop();
      if (p.value !== base) p.change(base);
      close();
    });
  }
  function reset() {
    if (p.reset !== undefined && p.value !== p.reset) p.change(p.reset);
  }
  function open(event: MouseEvent) {
    // A pointer has done it already. This is Enter, Space or a screen reader.
    if (event.detail) return;
    const { left, top, width, height } = trigger.getBoundingClientRect();
    setAt({ x: left + width / 2, y: top + height / 2 });
    requestAnimationFrame(() => thumb()?.focus({ preventScroll: true }));
  }
  return (
    <>
      <Button
        variant="bare"
        class="fader"
        style={{
          "--from": String(Math.min(zero(), level())),
          "--to": String(Math.max(zero(), level())),
        }}
        ref={(node: HTMLElement) => (trigger = node)}
        data-quiet={p.quiet ? "" : undefined}
        aria-label={`${name()}: ${text()}`}
        aria-expanded={at() ? "true" : "false"}
        title={
          `${p.label} · Hold and drag to adjust` +
          (p.reset === undefined ? "" : ` · Double-click for ${p.reset}${p.unit ?? ""}`)
        }
        onPointerDown={start}
        onDblClick={() => {
          if (!dragged) reset();
        }}
        onClick={open}
      >
        {!p.quiet && <span class="fader-name">{p.mark ?? p.label}</span>}
        <span class="fader-value">{text()}</span>
      </Button>
      <div
        ref={(node) => (panel = node)}
        class="fader-box"
        data-held={held() ? "" : undefined}
        popover="manual"
        role="group"
        aria-label={name()}
      >
        <NumericInput
          label={name()}
          min={p.min}
          max={p.max}
          step={p.step}
          unit={p.unit}
          value={p.value}
          change={p.change}
          commit={p.change}
        />
        <Slider<number>
          orientation="vertical"
          min={p.min}
          max={p.max}
          step={p.step}
          value={p.value}
          onValueChange={(value) => p.change(limit(value))}
        >
          <SliderControl class="fader-control">
            <SliderTrack class="fader-track">
              <SliderIndicator class="fader-fill" />
              <SliderThumb class="fader-thumb" aria-label={name()} />
            </SliderTrack>
          </SliderControl>
        </Slider>
      </div>
    </>
  );
}
