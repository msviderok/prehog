/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Show, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@ui-sdk/solid/hover-card";
import { ExternalLink } from "lucide";
import { Layer, icon } from "./Controls";

export function PackHoverCard(props: {
  title: string;
  cover?: string;
  /** The cover is the picture itself: all of it, on a ground that shows what is transparent. */
  pixels?: boolean;
  description?: string;
  license?: string;
  /** Where it comes from. */
  source?: string;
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
          {(cover) => (
            <img
              class="sfx-hcard-img"
              data-pixels={props.pixels ? "" : undefined}
              src={cover()}
              alt=""
              loading="lazy"
            />
          )}
        </Show>
        <div class="sfx-hcard-body">
          <div class="sfx-hcard-title">{props.title}</div>
          <Show when={props.description}>{(desc) => <p class="sfx-hcard-desc">{desc()}</p>}</Show>
          <Show when={props.license || props.source}>
            <div class="sfx-hcard-foot">
              <Show when={props.source}>
                {(source) => (
                  <a class="sfx-hcard-link" href={source()} target="_blank" rel="noreferrer">
                    {new URL(source()).hostname} {icon(ExternalLink)}
                  </a>
                )}
              </Show>
              <Show when={props.license}>{(lic) => <span class="badge">{lic()}</span>}</Show>
            </div>
          </Show>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
