/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal } from "solid-js";
import { Copy, Magnet, Trash2 } from "lucide";
import { Adjustment, NumberField } from "./ui/Adjustment";
import { Button } from "./ui/Button";
import { Action, AudioRange, Check, ContextMenu, Toggle, icon } from "./ui/Controls";
import { Flyout } from "./ui/Flyout";
import { Parts } from "./ui/Tabs";
import { SfxPacks } from "./SfxPacks";

/** Every control the editor added on its own, for /?engine=components. */
export function Components() {
  const [volume, setVolume] = createSignal(75);
  const [scale, setScale] = createSignal(1);
  const [x, setX] = createSignal(120);
  const [on, setOn] = createSignal(true);
  const [at, setAt] = createSignal<{ x: number; y: number } | null>(null);
  const none = () => {};
  const [part, setPart] = createSignal("adjustment");
  return (
    <>
      <Parts
        label="Components"
        value={part()}
        change={setPart}
        parts={[
          {
            id: "adjustment",
            name: "Adjustment",
            actions: () => (
              <Toggle tip="Toggle" on={on()} change={setOn}>
                {icon(Magnet)}
              </Toggle>
            ),
            body: () => (
              <div class="secin">
                <AudioRange label="Volume" min={0} max={100} value={volume()} change={setVolume} />
                <Adjustment
                  label="Scale"
                  min={0.05}
                  max={3}
                  step={0.01}
                  unit="×"
                  reset={1}
                  value={scale()}
                  change={setScale}
                  commit={setScale}
                />
                <div class="pair">
                  <NumberField
                    label="X"
                    min={-1000}
                    max={1000}
                    step={1}
                    reset={0}
                    value={x()}
                    change={setX}
                    commit={setX}
                  />
                  <NumberField
                    label="Y"
                    min={0}
                    max={0}
                    step={1}
                    reset={0}
                    value={0}
                    change={none}
                    commit={none}
                    disabled
                  />
                </div>
              </div>
            ),
          },
          {
            id: "popups",
            name: "Popups",
            body: () => (
              <div class="secin">
                <Button
                  onClick={(event: MouseEvent) => setAt({ x: event.clientX, y: event.clientY })}
                >
                  Context menu
                </Button>
                <Flyout label="Options" side="bottom" trigger="Fly-out">
                  <Check label="On" on={on()} change={setOn} />
                </Flyout>
                <Action tip="To the left" side="left">
                  Tooltip
                </Action>
              </div>
            ),
          },
          { id: "sounds", name: "Sounds", body: () => <SfxPacks /> },
        ]}
      />
      <ContextMenu
        label="Example"
        at={at()}
        close={() => setAt(null)}
        entries={[
          { heading: "Under the pointer" },
          { label: "Picked", checked: true, run: none },
          "line",
          { label: "Duplicate", icon: Copy, hint: "⌘D", run: none },
          { label: "Not now", disabled: true, run: none },
          { label: "Delete", icon: Trash2, hint: "⌫", danger: true, run: none },
        ]}
      />
    </>
  );
}
