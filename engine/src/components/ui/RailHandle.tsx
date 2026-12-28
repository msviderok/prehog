/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { resizeHandle } from "./gesture";
import { createSignal } from "solid-js";
import { dragRail, releaseRail, resetRail, type RailState } from "../../logic/rails";
export function RailHandle(p: {
  state: RailState;
  /** What is between the sidebar and the edge of the window, in px. */
  beside: number;
  update: (s: RailState, snap?: boolean) => void;
}) {
  const [active, setActive] = createSignal(false);
  const resize = resizeHandle();
  const raw = (e: PointerEvent) => innerWidth - p.beside - e.clientX;
  return (
    <div
      class="handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the panel"
      data-active={active() ? "" : undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const initial = p.state;
        setActive(true);
        resize(
          e,
          (ev) => {
            const { width, snapping } = dragRail(raw(ev));
            p.update({ ...initial, open: initial.open || !snapping, width }, snapping);
          },
          (ev) => {
            setActive(false);
            p.update(releaseRail(initial, raw(ev)));
          },
          () => {
            setActive(false);
            p.update(initial, false);
          },
        );
      }}
      onDblClick={() => p.update(resetRail())}
    />
  );
}
