/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Button as Primitive, type ButtonProps } from "@ui-sdk/solid/button";

export function Button(props: ButtonProps) {
  const layoutStyle = () =>
    props.class === "sect"
      ? { "justify-content": "flex-start" }
      : props.class === "sw"
        ? { width: "100%", height: "auto", "min-width": "0" }
        : ["lo-orow", "lo-asset", "ctx-item", "draft-row"].includes(String(props.class))
          ? { width: "100%", height: props.class === "lo-asset" ? "auto" : undefined }
          : props.class === "cell" || props.class?.toString().startsWith("strip")
            ? { height: "auto" }
            : !props["data-size"] && props.class !== "lo-plain"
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
