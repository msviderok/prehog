/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { For } from "solid-js";
import { SegmentedControl } from "@ui-sdk/solid/segmented-control";
import { Button } from "./Button";

/** One of a few, all of them in sight. More than seven, or long names: `Select`. */
export function Choices<T extends string | number>(p: {
  label: string;
  value: T | undefined;
  options: readonly (readonly [value: T, name: string])[];
  change: (value: T) => void;
}) {
  return (
    <SegmentedControl class="seg" role="group" aria-label={p.label} value={String(p.value ?? "")}>
      <For each={p.options}>
        {([value, name]) => (
          <Button
            variant="ghost"
            size="small"
            aria-pressed={value === p.value ? "true" : "false"}
            onClick={() => p.change(value)}
          >
            {name}
          </Button>
        )}
      </For>
    </SegmentedControl>
  );
}
