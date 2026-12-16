/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal } from "solid-js";
import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/solid/slider";
import { NumberInput, NumberInputControl } from "@ui-sdk/solid/number-input";
import { ranges, original } from "../../../../engine-bridge";
export function Adjustment(p: {
  field: keyof typeof ranges;
  value: number;
  change: (v: number) => void;
  commit: (v: number) => void;
}) {
  const [min, max] = ranges[p.field],
    step = p.field === "tile" ? 16 : 1,
    label = { tile: "Tile", opacity: "Opacity", hue: "Hue" }[p.field];
  const unit = { tile: "px", opacity: "%", hue: "°" }[p.field];
  const [editing, setEditing] = createSignal(false);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  let start = 0,
    base = 0;
  const scrub = (e: PointerEvent) => clamp(base + ((e.clientX - start) * (max - min)) / 300);
  return (
    <div class="sl">
      <span
        class="sl-label"
        title={"Drag to adjust " + label}
        onPointerDown={(e) => {
          start = e.clientX;
          base = p.value;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) p.change(scrub(e));
        }}
        onPointerUp={(e) => p.commit(scrub(e))}
      >
        {label}
      </span>
      <Slider<number>
        min={min}
        max={max}
        step={step}
        value={p.value}
        onValueChange={p.change}
        onValueCommit={p.commit}
      >
        <SliderControl
          class="track"
          title="Double-click to reset"
          onDblClick={() => p.commit(original[p.field])}
        >
          <SliderTrack>
            <SliderIndicator class="fill" />
            <SliderThumb class="thumb" aria-label={label} />
          </SliderTrack>
        </SliderControl>
      </Slider>
      <NumberInput
        style={{ position: "relative", display: "flex", "align-items": "center" }}
        min={min}
        max={max}
        step={step}
        value={p.value}
        onValueCommit={(v) => {
          if (v !== null && v !== p.value) p.commit(clamp(v));
        }}
      >
        <NumberInputControl
          class="num"
          aria-label={label + " value"}
          style={{ "padding-right": editing() ? "6px" : unit === "px" ? "21px" : "17px" }}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.value = String(p.value);
          }}
        />
        {!editing() && (
          <span style={{ position: "absolute", right: "6px", "pointer-events": "none" }}>
            {unit}
          </span>
        )}
      </NumberInput>
    </div>
  );
}
