/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Show, type ParentProps } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChevronDown } from "lucide";
import { Button } from "./Button";
import { icon } from "./Controls";
import { Value } from "./Text";

/** A part of a panel that closes. The lists that are open share the height. */
export function Section(
  p: ParentProps<{
    name: string;
    count?: number;
    state: readonly [open: () => boolean, set: (open: boolean) => void];
    /** Only as high as what is in it. */
    fit?: boolean;
    /** At the end of the header, while it is open. */
    actions?: JSX.Element;
  }>,
) {
  const open = () => p.state[0]();
  return (
    <section class="section" data-open={String(open())} data-fit={p.fit ? "" : undefined}>
      <div class="section-head">
        <Button
          variant="bare"
          class="section-title"
          aria-expanded={open() ? "true" : "false"}
          onClick={() => p.state[1](!open())}
        >
          {icon(ChevronDown)}
          <span>{p.name}</span>
          <Show when={p.count !== undefined}>
            <Value>{p.count}</Value>
          </Show>
        </Button>
        <Show when={open()}>{p.actions}</Show>
      </div>
      <div class="section-body">{p.children}</div>
    </section>
  );
}
