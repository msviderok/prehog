/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Show, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@ui-sdk/solid/hover-card";
import { Layer } from "./Controls";

export function PackHoverCard(props: {
  title: string;
  cover?: string;
  description?: string;
  license?: string;
  href?: string;
  onOpenChange?: (open: boolean) => void;
  children: JSX.Element;
}) {
  const layer = useContext(Layer);
  return (
    <HoverCard
      container={layer}
      delay={250}
      closeDelay={120}
      onOpenChange={(open) => props.onOpenChange?.(open)}
    >
      <HoverCardTrigger
        href={props.href}
        render={(attrs) => (
          <span
            {...attrs}
            class="tree-name sfx-hcard-trigger"
            ref={attrs.ref as (el: HTMLSpanElement) => void}
          >
            {props.children}
          </span>
        )}
      />
      <HoverCardContent class="sfx-hcard" side="left" sideOffset={10} align="start">
        <Show when={props.cover}>
          {(cover) => <img class="sfx-hcard-img" src={cover()} alt="" loading="lazy" />}
        </Show>
        <div class="sfx-hcard-body">
          <div class="sfx-hcard-title">{props.title}</div>
          <Show when={props.description}>{(desc) => <p class="sfx-hcard-desc">{desc()}</p>}</Show>
          <Show when={props.license}>
            {(lic) => (
              <div class="sfx-hcard-foot">
                <span class="badge">{lic()}</span>
              </div>
            )}
          </Show>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
