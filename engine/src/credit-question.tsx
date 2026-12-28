/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor styles. */
import { createSignal, For, Show } from "solid-js";
import { Button } from "./components/ui/Button";
import { Dialog } from "./components/ui/Dialog";
import { TextField } from "./components/ui/Field";
import { FormRow, Notice, TextLink } from "./components/ui/Text";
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
    <Dialog
      title={credit.pack}
      picture={<img src={src} alt="" />}
      aside={<Show when={credit.source}>{(url) => <TextLink href={url()}>Source</TextLink>}</Show>}
      ref={(node) => queueMicrotask(() => node.isConnected && node.showModal())}
      onClose={() => finish(false)}
      footer={
        <>
          <Button variant="ghost" onClick={() => finish(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="credit-form"
            variant="primary"
            disabled={!completeReview(review())}
          >
            Confirm
          </Button>
        </>
      }
    >
      <form
        id="credit-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (confirm(review())) finish(true);
          else setRefused(true);
        }}
      >
        <For each={fields}>
          {([name, label]) => (
            <FormRow label={label}>
              <TextField
                label={label}
                required
                maxlength={8192}
                value={review()[name]}
                change={(value) => {
                  setRefused(false);
                  setReview((before) => ({ ...before, [name]: value }));
                }}
              />
            </FormRow>
          )}
        </For>
      </form>
      <Show when={evidence.length}>
        <details>
          <summary>License text</summary>
          <For each={evidence}>{(text) => <p>{text}</p>}</For>
        </details>
      </Show>
      <Show when={refused()}>
        <Notice tone="error">These rights don't allow using it.</Notice>
      </Show>
    </Dialog>
  );
}
