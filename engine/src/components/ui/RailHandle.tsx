/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { resizeHandle } from "./gesture";
import { createSignal } from "solid-js";
import { dragRail, releaseRail, resetRail, type Side, type RailState } from "../../logic/rails";
export function RailHandle(p: {
  side: Side;
  state: RailState;
  update: (s: RailState, snap?: boolean) => void;
}) {
  const [active, setActive] = createSignal(false);
  const resize = resizeHandle();
  const raw = (e: PointerEvent) => (p.side === "left" ? e.clientX : innerWidth - e.clientX);
  return (
    <div
      class="handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={"Resize " + (p.side === "left" ? "Layers" : "inspector")}
      title="Drag to resize or close · Double-click for the default width"
      data-side={p.side}
      data-active={active() ? "" : undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const initial = p.state;
        setActive(true);
        resize(
          e,
          (ev) => {
            const { width, snapping } = dragRail(p.side, raw(ev));
            p.update({ ...initial, open: initial.open || !snapping, width }, snapping);
          },
          (ev) => {
            setActive(false);
            p.update(releaseRail(p.side, initial, raw(ev)));
          },
          () => {
            setActive(false);
            p.update(initial, false);
          },
        );
      }}
      onDblClick={() => p.update(resetRail(p.side))}
    />
  );
}
