/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For } from "solid-js";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween,
} from "lucide";
import { Action, icon } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import { arrange } from "./logic/selection";

const icons = {
  x: [AlignStartVertical, AlignCenterVertical, AlignEndVertical],
  y: [AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal],
};
const names = {
  x: ["Align left", "Align centres", "Align right"],
  y: ["Align top", "Align middles", "Align bottom"],
};

/** Lines up what is selected. */
export function AlignTools(props: { editor: LayoutEditor }) {
  const e = props.editor;
  const few = () => e.layers.selected().length < 3;
  const align = (axis: "x" | "y", mode: Parameters<typeof arrange>[2]) =>
    e.edit(arrange(e.layers.boxes(), axis, mode));
  return (
    <div class="acts split">
      <For each={["x", "y"] as const}>
        {(axis) => (
          <span>
            <For each={["start", "center", "end"] as const}>
              {(mode, i) => (
                <Action size="icon" tip={names[axis][i()]!} onClick={() => align(axis, mode)}>
                  {icon(icons[axis][i()]!)}
                </Action>
              )}
            </For>
          </span>
        )}
      </For>
      <span>
        <Action
          size="icon"
          tip="Spread evenly across"
          disabled={few()}
          onClick={() => align("x", "distribute")}
        >
          {icon(AlignHorizontalSpaceBetween)}
        </Action>
        <Action
          size="icon"
          tip="Spread evenly down"
          disabled={few()}
          onClick={() => align("y", "distribute")}
        >
          {icon(AlignVerticalSpaceBetween)}
        </Action>
      </span>
    </div>
  );
}
