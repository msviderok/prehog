import { onCleanup } from "solid-js";

// The editor catches Escape in its keyboard handler, including when the
// pointer gesture started without focusing the control.
export function onCancel(event: PointerEvent, signal: AbortSignal, cancel: () => void) {
  (event.target as Element).getRootNode().addEventListener(
    "cancelgesture",
    (ev) => {
      ev.preventDefault();
      cancel();
    },
    { signal },
  );
  window.addEventListener("blur", cancel, { signal });
  window.addEventListener(
    "pointercancel",
    (ev) => {
      if (ev.pointerId === event.pointerId) cancel();
    },
    { signal, capture: true },
  );
}

/** One pointer owns the separator until release or cancellation. */
export function resizeHandle() {
  let controller: AbortController | undefined;
  onCleanup(() => controller?.abort());
  return (
    event: PointerEvent,
    move: (ev: PointerEvent) => void,
    release: (ev: PointerEvent) => void,
    cancel: () => void,
  ) => {
    if (controller || event.button !== 0) return;
    const node = event.currentTarget as HTMLElement;
    node.setPointerCapture(event.pointerId);
    controller = new AbortController();
    const { signal } = controller;
    const stop = () => {
      controller?.abort();
      controller = undefined;
      if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    };
    node.addEventListener(
      "pointermove",
      (ev) => {
        if (ev.pointerId === event.pointerId) move(ev);
      },
      { signal },
    );
    node.addEventListener(
      "pointerup",
      (ev) => {
        if (ev.pointerId !== event.pointerId) return;
        stop();
        release(ev);
      },
      { signal },
    );
    onCancel(event, signal, () => {
      stop();
      cancel();
    });
  };
}
