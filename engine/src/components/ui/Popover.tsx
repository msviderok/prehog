/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor styles. */
import { createEffect, onCleanup } from "solid-js";
import type { JSX } from "@solidjs/web";

export function Popover(props: {
  open: boolean;
  trigger: () => HTMLElement | undefined;
  onCancel: () => void;
  children: JSX.Element;
  labelId?: string;
}) {
  let panel!: HTMLDivElement;
  createEffect(
    () => props.open,
    (open) => {
      if (!open) {
        panel.hidePopover();
        return;
      }

      panel.showPopover();
      const controller = new AbortController();
      const options = { capture: true, signal: controller.signal };
      document.addEventListener(
        "pointerdown",
        (event) => {
          const path = event.composedPath();
          const trigger = props.trigger();
          if (!path.includes(panel) && !(trigger && path.includes(trigger))) props.onCancel();
        },
        options,
      );
      panel.addEventListener(
        "dismiss",
        () => {
          props.onCancel();
          props.trigger()?.focus();
        },
        options,
      );
      onCleanup(() => controller.abort());
    },
  );

  return (
    <div
      ref={panel}
      class="cmp lo-confirm lo-popover"
      popover="manual"
      role="dialog"
      aria-labelledby={props.labelId ?? "lo-publish-question"}
    >
      {props.children}
    </div>
  );
}
