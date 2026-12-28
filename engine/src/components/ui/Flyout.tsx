/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./Button";

/** Options next to a button, there while the pointer is on them. A click keeps them open until the next one, a click elsewhere or Escape. */
export function Flyout(p: {
  label: string;
  /** What is on the button. */
  trigger: JSX.Element;
  /** The class of a `bare` button. Without it the button is a ghost. */
  class?: string;
  /** Something in it is not as usual, and the button says so. */
  active?: boolean;
  side: "left" | "bottom";
  /** What the options stay inside, when the button can be anywhere. */
  within?: DOMRect;
  children: JSX.Element;
}) {
  const [hovered, setHovered] = createSignal(false);
  const [pinned, setPinned] = createSignal(false);
  let node!: HTMLDivElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hover = (on: boolean) => {
    clearTimeout(timer);
    // Time to cross the gap, and not to open on the way to something else.
    timer = setTimeout(() => setHovered(on), on ? 60 : 160);
  };
  onCleanup(() => clearTimeout(timer));
  function close() {
    clearTimeout(timer);
    setPinned(false);
    setHovered(false);
  }
  createEffect(pinned, (on) => {
    if (!on) return;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.composedPath().includes(node)) close();
      },
      options,
    );
    node.addEventListener("dismiss", close, options);
    return () => controller.abort();
  });
  createEffect(
    () => (pinned() || hovered() ? p.within : undefined),
    (within) => {
      const box = within && node.querySelector<HTMLElement>(".fly-box");
      if (!box) return;
      box.style.translate = "";
      const rect = box.getBoundingClientRect();
      const left = Math.max(
        within.left + 6 - rect.left,
        Math.min(0, within.right - 6 - rect.right),
      );
      const above = rect.bottom > within.bottom - 6;
      box.style.translate = `${left}px ${above ? node.getBoundingClientRect().top - 6 - rect.bottom : 0}px`;
    },
  );
  return (
    <div
      class="fly"
      ref={(el) => (node = el)}
      data-side={p.side}
      data-pinned={pinned() ? "" : undefined}
      data-active={p.active ? "" : undefined}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") hover(true);
      }}
      onPointerLeave={() => hover(false)}
    >
      <Button
        {...(p.class
          ? { variant: "bare" as const, class: p.class }
          : { variant: "ghost" as const })}
        aria-label={p.label}
        aria-expanded={pinned() || hovered() ? "true" : "false"}
        onClick={() => (pinned() ? close() : setPinned(true))}
      >
        {p.trigger}
      </Button>
      <Show when={pinned() || hovered()}>
        <div class="fly-box" role="group" aria-label={p.label}>
          {p.children}
        </div>
      </Show>
    </div>
  );
}
