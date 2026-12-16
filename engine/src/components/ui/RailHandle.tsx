/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal } from "solid-js";
import { dragRail, releaseRail, resetRail, type Side, type RailState } from "../../logic/rails";
export function RailHandle(p: {
  side: Side;
  state: RailState;
  update: (s: RailState, snap?: boolean) => void;
}) {
  const [active, setActive] = createSignal(false);
  const raw = (e: PointerEvent) => (p.side === "left" ? e.clientX : innerWidth - e.clientX);
  return (
    <div
      class="handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="Drag to resize · drag closed to snap"
      data-active={active() ? "" : undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
      }}
      onPointerMove={(e) => {
        if (active()) {
          const { width, snapping } = dragRail(p.side, raw(e));
          p.update({ ...p.state, width }, snapping);
        }
      }}
      onPointerCancel={() => {
        setActive(false);
        p.update({ ...p.state, width: p.state.last });
      }}
      onPointerUp={(e) => {
        setActive(false);
        p.update(releaseRail(p.side, p.state, raw(e)));
      }}
      onDblClick={() => p.update(resetRail(p.side))}
    />
  );
}
