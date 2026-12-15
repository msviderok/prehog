import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/solid/slider";

export function Adjustment(props: {
  label: string;
  unit: string;
  value: number;
  bounds: readonly [number, number];
  step: number;
  change: (value: number) => void;
  commit: (value: number) => void;
}) {
  return (
    <Slider<number>
      class="adjustment"
      min={props.bounds[0]}
      max={props.bounds[1]}
      step={props.step}
      value={props.value}
      onValueChange={(v) => props.change(v)}
      onValueCommit={(v) => props.commit(v)}
    >
      <span>{props.label}</span>
      <SliderControl class="rail">
        <SliderTrack class="track">
          <SliderIndicator class="fill" />
          <SliderThumb class="thumb" aria-label={props.label} />
        </SliderTrack>
      </SliderControl>
      <span>
        {props.value}
        {props.unit}
      </span>
    </Slider>
  );
}
