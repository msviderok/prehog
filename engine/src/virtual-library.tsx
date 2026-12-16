/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createMemo, createSignal, For, onCleanup } from "solid-js";
import type { JSX } from "@solidjs/web";
import { anchoredScroll, gridHeight, swatchLayout, visibleItems } from "./library-geometry";

type Layout = { columns: number; pitch: number; width: number; height: number };
const initialLayout: Layout = { columns: 1, pitch: 1, width: 0, height: 0 };

export function VirtualLibrary(props: {
  count: number;
  reset: unknown;
  swatches?: JSX.HTMLAttributes<HTMLDivElement>;
  cardPitch?: number;
  children: (
    index: number,
    style: () => JSX.CSSProperties,
    firstVisible: () => number,
  ) => JSX.Element;
}) {
  const [layout, setLayout] = createSignal(initialLayout);
  const [scroll, setScroll] = createSignal(0);
  const range = createMemo(() => {
    const { columns, pitch, height } = layout();
    return visibleItems(props.count, columns, pitch, scroll(), height);
  });
  const indices = createMemo(() => {
    const { start, end } = range();
    return Array.from({ length: end - start }, (_, index) => start + index);
  });
  const firstVisible = () => Math.floor(scroll() / layout().pitch) * layout().columns;
  let port!: HTMLDivElement;
  let observer: ResizeObserver | undefined;
  let previous = initialLayout;
  let previousReset: unknown;
  let anchor = 0;
  let knownTop = 0;

  function readScroll() {
    const top = port.scrollTop;
    const { columns, pitch, height } = previous;
    if (top !== knownTop) {
      anchor = Math.floor(top / pitch) * columns;
      knownTop = top;
    }
    const { start, end } = visibleItems(props.count, columns, pitch, top, height);
    const active = document.activeElement?.closest<HTMLElement>("[data-library-index]");
    if (active && port.contains(active)) {
      const index = Number(active.dataset.libraryIndex);
      if (index < start || index >= end) port.focus({ preventScroll: true });
    }
    setScroll(top);
  }

  function measure(count: number, reset: unknown) {
    const parent = port.parentElement!;
    const width = port.clientWidth;
    const { columns, pitch } = props.cardPitch
      ? { columns: 1, pitch: props.cardPitch }
      : swatchLayout(width, 56);
    if (port.scrollTop !== knownTop) {
      anchor = Math.floor(port.scrollTop / previous.pitch) * previous.columns;
    }
    if (reset !== previousReset) anchor = 0;
    const sameRows = columns === previous.columns && pitch === previous.pitch;
    const top =
      reset === previousReset && sameRows ? port.scrollTop : anchoredScroll(anchor, columns, pitch);
    previousReset = reset;
    if (props.cardPitch) port.style.height = parent.clientHeight + "px";
    else port.style.height = gridHeight(count, columns, pitch, parent.clientHeight) + "px";

    const height = port.clientHeight;
    const next = { columns, pitch, width, height };
    // Wait until the spacer reflects the new row count before restoring the anchor.
    (port.firstElementChild as HTMLElement).style.height =
      Math.ceil(count / columns) * pitch + "px";
    previous = next;
    port.scrollTop = top;
    knownTop = port.scrollTop;
    port.dataset.columns = String(columns);
    port.dataset.pitch = String(pitch);
    if (
      width !== layout().width ||
      columns !== layout().columns ||
      pitch !== layout().pitch ||
      height !== layout().height
    ) {
      setLayout(next);
    }
    readScroll();
  }

  createEffect(
    () => [props.count, props.reset] as const,
    ([count, reset]) => {
      if (!observer) {
        observer = new ResizeObserver(() => measure(props.count, props.reset));
        observer.observe(port.parentElement!);
        observer.observe(port);
      }
      measure(count, reset);
    },
  );
  onCleanup(() => observer?.disconnect());

  return (
    <div
      {...props.swatches}
      ref={port}
      class={props.swatches ? "library-virtual swatches" : "library-virtual"}
      tabindex={-1}
      onScroll={readScroll}
    >
      <div class="library-space">
        <For each={indices()}>
          {(index) => {
            const cell = () => layout().width / layout().columns;
            return props.children(
              index,
              () => ({
                top: Math.floor(index / layout().columns) * layout().pitch + "px",
                left: (index % layout().columns) * cell() + "px",
                width: Math.max(0, cell() - 4) + "px",
                height: layout().pitch - (props.cardPitch ? 10 : 4) + "px",
              }),
              firstVisible,
            );
          }}
        </For>
      </div>
    </div>
  );
}
