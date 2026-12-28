/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, omit, onCleanup, type ParentProps } from "solid-js";
import { Check, Copy, Trash2 } from "lucide";
import { Action, icon, type ActionProps } from "./Controls";

/**
 * When a button at the end of a row is there. It always is without one.
 * - `narrow`: in a narrow panel only with the pointer or the focus on the row
 * - `keep`: the same, but it stays while it is on
 * - `hover`: with the pointer or the focus on the row, or while it is on
 * - `fade`: the same as `hover`, and it keeps its place
 */
export type Reveal = "narrow" | "keep" | "hover" | "fade";
type RowActionProps = Omit<ActionProps, "variant" | "size" | "class" | "style" | "onClick"> & {
  reveal?: Reveal;
  armed?: boolean;
  onClick: () => void;
};

/** What stands at the end of a row: values first, then its buttons. */
export function RowEnd(p: ParentProps) {
  return (
    <span
      class="row-end"
      ref={(node) =>
        // The tree would take these two for the row, and nobody could press a button in it.
        node.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") event.stopPropagation();
        })
      }
    >
      {p.children}
    </span>
  );
}
/** A button in a row. The row does not hear the click. */
export function RowAction(props: RowActionProps) {
  const rest = omit(props, "reveal", "armed", "onClick");
  return (
    <Action
      {...rest}
      variant={props.armed ? "warn" : "ghost"}
      size="icon-sm"
      data-reveal={props.reveal}
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        props.onClick();
      }}
    />
  );
}
/** Copies a text. A tick shows for a moment that it worked, and the tooltip says so if it did not. */
export function CopyAction(p: {
  /** What is copied, like "id". */
  what: string;
  /** Whose it is. */
  label: string;
  text: string;
  reveal?: Reveal;
}) {
  const [result, setResult] = createSignal<"copied" | "failed" | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  async function copy() {
    const worked = await navigator.clipboard.writeText(p.text).then(
      () => true,
      () => false,
    );
    clearTimeout(timer);
    setResult(worked ? "copied" : "failed");
    timer = setTimeout(() => setResult(null), 1500);
  }
  return (
    <RowAction
      reveal={p.reveal}
      forceOpen={result() !== null}
      tip={
        result() === "copied"
          ? "Copied"
          : result() === "failed"
            ? "Could not copy"
            : `Copy ${p.what}`
      }
      aria-label={`Copy ${p.what} of ${p.label}`}
      onClick={() => void copy()}
    >
      {icon(result() === "copied" ? Check : Copy)}
    </RowAction>
  );
}
/** Deleting takes two clicks within three seconds. */
export function DeleteAction(p: {
  label: string;
  /** Why it can't be deleted. */
  blocked?: string;
  busy?: boolean;
  run: () => void;
}) {
  const [armed, setArmed] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  function press() {
    if (p.blocked || p.busy) return;
    clearTimeout(timer);
    if (armed()) {
      setArmed(false);
      p.run();
      return;
    }
    setArmed(true);
    timer = setTimeout(() => setArmed(false), 3000);
  }
  const ready = () => armed() && !p.blocked;
  return (
    <RowAction
      reveal="fade"
      armed={ready()}
      forceOpen={ready()}
      tip={p.blocked ?? (ready() ? "Click again to delete" : "Delete")}
      aria-label={`${ready() ? "Confirm delete" : "Delete"} ${p.label}`}
      disabled={!!p.blocked || p.busy}
      onClick={press}
    >
      {icon(Trash2)}
    </RowAction>
  );
}
