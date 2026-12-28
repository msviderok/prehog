/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createSignal, Show } from "solid-js";
import { Search, X } from "lucide";
import { Input } from "@ui-sdk/solid/input";
import { Button } from "./Button";
import { Action, icon } from "./Controls";

/** A line of text. */
export function TextField(props: {
  label: string;
  value: string;
  change: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  maxlength?: number;
}) {
  return (
    <label class="input">
      <Input
        aria-label={props.label}
        placeholder={props.placeholder}
        required={props.required}
        maxlength={props.maxlength}
        value={props.value}
        onValueChange={(value) => props.change(value)}
      />
    </label>
  );
}

/** Adds something with a name to a list: a field and its button in one line. Enter adds too. */
export function AddField(props: {
  /** What is added, like "note". */
  what: string;
  maxlength?: number;
  add: (text: string) => void;
}) {
  const [text, setText] = createSignal("");
  return (
    <form
      class="add-field"
      onSubmit={(event) => {
        event.preventDefault();
        const value = text().trim();
        if (!value) return;
        props.add(value);
        setText("");
      }}
    >
      <TextField
        label={`New ${props.what}`}
        placeholder={`New ${props.what}`}
        maxlength={props.maxlength ?? 100}
        value={text()}
        change={setText}
      />
      <Button type="submit" disabled={!text().trim()}>
        Add
      </Button>
    </form>
  );
}

/** The search of a list. The `/` key finds it by `data-search`. */
export function SearchField(props: {
  /** What is searched, like "Search the library". On screen it is only "Search". */
  label: string;
  value: string;
  change: (value: string) => void;
  autofocus?: boolean;
}) {
  return (
    <label class="input">
      {icon(Search)}
      <Input
        data-search=""
        aria-label={props.label}
        placeholder="Search"
        autofocus={props.autofocus}
        value={props.value}
        onValueChange={(value) => props.change(value)}
      />
      <Show when={props.value}>
        <Action tip="Clear search" onClick={() => props.change("")}>
          {icon(X)}
        </Action>
      </Show>
    </label>
  );
}

/** A name that looks like a title until it is edited. Enter or leaving keeps it, Escape does not. */
export function TitleField(props: {
  label: string;
  value: string;
  commit: (value: string) => void;
}) {
  return (
    <input
      class="title-field"
      aria-label={props.label}
      maxlength={100}
      value={props.value}
      onBlur={(event) => props.commit(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
        event.stopPropagation();
        if (event.key === "Escape") event.currentTarget.value = props.value;
        event.currentTarget.blur();
      }}
    />
  );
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
