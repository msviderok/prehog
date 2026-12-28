/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button as Primitive, type ButtonProps as PrimitiveProps } from "@ui-sdk/solid/button";

export type ButtonVariant = "secondary" | "primary" | "warn" | "ghost";
/** 28px, 24px, and the same two without a text. */
export type ButtonSize = "default" | "small" | "icon" | "icon-sm";
type Looks =
  | { variant?: ButtonVariant; size?: ButtonSize; class?: never; style?: never }
  /** A row, a tile or a pill: no look of its own. Its class is in `editor.css`. */
  | { variant: "bare"; size?: never; class: string; style?: JSX.CSSProperties };
export type ButtonProps = Omit<PrimitiveProps, "class" | "style"> & Looks;

export function Button(props: ButtonProps) {
  const rest = omit(props, "variant", "size", "class", "style");
  const bare = () => props.variant === "bare";
  return (
    <Primitive
      {...rest}
      focusableWhenDisabled
      class={bare() ? "bare " + props.class : "button"}
      style={props.style}
      data-variant={bare() ? undefined : (props.variant ?? "secondary")}
      data-size={bare() ? undefined : (props.size ?? "default")}
    />
  );
}
