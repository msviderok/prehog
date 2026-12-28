/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createUniqueId, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { X } from "lucide";
import { Action, icon } from "./Controls";

/** A question or a page over everything. The browser keeps the focus in it and closes it with Escape. */
export function Dialog(p: {
  title: string;
  /** A large one keeps its height and scrolls. */
  size?: "small" | "large";
  /** Before the title. */
  picture?: JSX.Element;
  /** After the title. */
  aside?: JSX.Element;
  /** What it ends with, the main button last. */
  footer?: JSX.Element;
  ref: (node: HTMLDialogElement) => void;
  onClose: () => void;
  /** Never empty. A question says here what changes and what stays. */
  children: JSX.Element;
}) {
  const id = createUniqueId();
  let dialog!: HTMLDialogElement;
  return (
    <dialog
      class="dialog"
      data-size={p.size ?? "small"}
      aria-labelledby={id}
      ref={(node) => {
        dialog = node;
        p.ref(node);
      }}
      onClose={() => p.onClose()}
    >
      <div class="dialog-head">
        {p.picture}
        <h2 id={id}>{p.title}</h2>
        {p.aside}
        <Action tip="Close" hint="Esc" onClick={() => dialog.close()}>
          {icon(X)}
        </Action>
      </div>
      <div class="dialog-body">{p.children}</div>
      <Show when={p.footer}>
        <div class="dialog-foot">{p.footer}</div>
      </Show>
    </dialog>
  );
}
