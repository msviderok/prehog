/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Show, type ParentProps } from "solid-js";
import type { JSX } from "@solidjs/web";

/** One line about what is above or below it. An error is read out at once, a status when there is time. */
export function Notice(p: ParentProps<{ tone?: "info" | "status" | "error"; icon?: JSX.Element }>) {
  const role = () => (p.tone === "error" ? "alert" : p.tone === "status" ? "status" : undefined);
  return (
    <p class="notice" data-tone={p.tone ?? "info"} role={role()}>
      {p.icon}
      <span>{p.children}</span>
    </p>
  );
}
const nothing = {
  none: "Nothing here yet",
  search: "Nothing found",
  loading: "Loading…",
} as const;
/** Instead of a list with nothing in it, and why: there is none, none matches, or it is on its way. */
export function Empty(p: { because: keyof typeof nothing }) {
  return <div class="empty">{nothing[p.because]}</div>;
}
/** The name over a part of a list or a form that does not close. One that closes is a `Section`. */
export function GroupHead(p: { name: string; count?: number | string; actions?: JSX.Element }) {
  return (
    <div class="group-head">
      <span>{p.name}</span>
      <Show when={p.count !== undefined}>
        <Value>{p.count}</Value>
      </Show>
      {p.actions}
    </div>
  );
}
/** A number or a word at the end of a row. With a width they stand under each other. */
export function Value(p: ParentProps<{ width?: "s" | "m" }>) {
  return (
    <span class="value" data-width={p.width}>
      {p.children}
    </span>
  );
}
export function Badge(p: ParentProps) {
  return <span class="badge">{p.children}</span>;
}
export function Kbd(p: ParentProps) {
  return <kbd>{p.children}</kbd>;
}
export function Divider() {
  return <hr class="divider" />;
}
/** A page outside of the game, in its own tab. */
export function TextLink(p: ParentProps<{ href: string }>) {
  return (
    <a class="link" href={p.href} target="_blank" rel="noopener noreferrer">
      {p.children}
    </a>
  );
}
/** A name and its control, side by side. */
export function FormRow(p: ParentProps<{ label: string }>) {
  return (
    <div class="form-row">
      <span aria-hidden="true">{p.label}</span>
      {p.children}
    </div>
  );
}
