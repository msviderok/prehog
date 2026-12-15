import { Button as Primitive, type ButtonProps } from "@ui-sdk/solid/button";

export function Button(props: ButtonProps) {
  return <Primitive {...props} class="button" />;
}
