/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor styles. */
import { createSignal, For, Show } from "solid-js";
import { Button } from "./components/ui/Button";
import { EditorInput } from "./components/ui/Field";
import { completeReview } from "./credits";
import type { CreditQuestion as Question } from "./layout-editor";

const fields = [
  ["creator", "Creator"],
  ["license", "License"],
  ["attribution", "Credit line"],
] as const;

/** Asked once per pack, on the first drop. Nothing is saved before the answer. */
export function CreditQuestion(props: { question: Question }) {
  const { credit, src, evidence, confirm, answer } = props.question;
  const [review, setReview] = createSignal({
    creator: credit.creator,
    license: credit.license,
    attribution: credit.attribution || [credit.pack, credit.creator].filter(Boolean).join(" by "),
  });
  const [refused, setRefused] = createSignal(false);
  let done = false;
  function finish(yes: boolean) {
    if (done) return;
    done = true;
    answer(yes);
  }
  return (
    <dialog
      class="credit-question"
      aria-labelledby="credit-title"
      ref={(node) => queueMicrotask(() => node.isConnected && node.showModal())}
      onClose={() => finish(false)}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (confirm(review())) finish(true);
          else setRefused(true);
        }}
      >
        <header>
          <img src={src} alt="" />
          <b id="credit-title">{credit.pack}</b>
          <Show when={credit.source}>
            <a href={credit.source} target="_blank" rel="noopener noreferrer">
              Source
            </a>
          </Show>
        </header>
        <For each={fields}>
          {([name, label]) => (
            <label>
              <span>{label}</span>
              <EditorInput
                class="lo-layer-input"
                required
                maxlength={8192}
                value={review()[name]}
                onInput={(event) => {
                  const { value } = event.currentTarget;
                  setRefused(false);
                  setReview((before) => ({ ...before, [name]: value }));
                }}
              />
            </label>
          )}
        </For>
        <Show when={evidence.length}>
          <details>
            <summary>License text</summary>
            <For each={evidence}>{(text) => <p>{text}</p>}</For>
          </details>
        </Show>
        <Show when={refused()}>
          <p role="alert">These rights don't allow using it.</p>
        </Show>
        <footer>
          <Button type="button" data-variant="ghost" onClick={() => finish(false)}>
            Cancel
          </Button>
          <Button type="submit" data-variant="primary" disabled={!completeReview(review())}>
            Confirm
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
