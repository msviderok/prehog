/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Button as Primitive, type ButtonProps } from "@ui-sdk/solid/button";

export function Button(props: ButtonProps) {
  const layoutStyle = () =>
    props.class === "sect"
      ? { "justify-content": "flex-start" }
      : props.class === "sw"
        ? { width: "100%", height: "auto", "min-width": "0" }
        : props.class === "lo-orow" || props.class === "lo-asset"
          ? { width: "100%", height: props.class === "lo-asset" ? "auto" : undefined }
          : props.class === "cell" || props.class?.toString().startsWith("strip")
            ? { height: "auto" }
            : !props["data-size"]
              ? { width: "auto" }
              : undefined;
  return (
    <Primitive
      {...props}
      style={typeof props.style === "string" ? props.style : { ...layoutStyle(), ...props.style }}
      focusableWhenDisabled
      class={props.class ?? "button"}
    />
  );
}
