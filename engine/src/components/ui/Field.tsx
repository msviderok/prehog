/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import type { JSX } from "@solidjs/web";
import { Input } from "@ui-sdk/solid/input";

export function Field(props: {
  label: string;
  value: string;
  change: (value: string) => void;
  placeholder?: string | false;
  required?: boolean;
  maxlength?: number;
}) {
  return (
    <Input
      class="field"
      aria-label={props.label}
      placeholder={props.placeholder === false ? undefined : (props.placeholder ?? props.label)}
      required={props.required}
      maxlength={props.maxlength}
      value={props.value}
      onValueChange={(value) => props.change(value)}
    />
  );
}

export function Filter(props: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  change: (value: string) => void;
}) {
  return (
    <select
      class="field"
      aria-label={props.label}
      onChange={(event) => props.change(event.currentTarget.value)}
    >
      {props.options.map((item) => (
        <option value={item.value} selected={props.value === item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

export function EditorInput(props: JSX.IntrinsicElements["input"]) {
  return <input {...props} />;
}
