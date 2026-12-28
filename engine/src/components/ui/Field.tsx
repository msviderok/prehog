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

/** A name in a row of a tree, while it is changed. Nothing it hears reaches the row. */
export function RenameInput(props: { value: string; close: (name: string | null) => void }) {
  let done = false;
  function close(name: string | null) {
    if (done) return;
    done = true;
    props.close(name);
  }
  function mount(node: HTMLInputElement) {
    for (const type of ["pointerdown", "mousedown", "click", "dblclick"])
      node.addEventListener(type, (event) => event.stopPropagation());
    node.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
      event.preventDefault();
      close(event.key === "Enter" ? node.value : null);
    });
    node.addEventListener("blur", () => close(node.value));
    // The menu it was opened from gives the focus back first.
    requestAnimationFrame(() => {
      node.focus();
      node.select();
    });
  }
  return (
    <input class="tree-rename" aria-label="Name" maxlength={100} value={props.value} ref={mount} />
  );
}
