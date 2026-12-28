/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Show, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@ui-sdk/solid/hover-card";
import { ExternalLink } from "lucide";
import { Layer, icon } from "./Controls";
import { Badge, TextLink } from "./Text";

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
            class="tree-name card-trigger"
            ref={attrs.ref as (el: HTMLSpanElement) => void}
          >
            {props.children}
          </span>
        )}
      />
      <HoverCardContent class="card" side="left" sideOffset={10} align="start">
        <Show when={props.cover}>
          {(cover) => (
            <img
              class="card-img"
              data-pixels={props.pixels ? "" : undefined}
              src={cover()}
              alt=""
              loading="lazy"
            />
          )}
        </Show>
        <div class="card-body">
          <div class="card-title">{props.title}</div>
          <Show when={props.description}>{(desc) => <p class="card-desc">{desc()}</p>}</Show>
          <Show when={props.license || props.source}>
            <div class="card-foot">
              <Show when={props.source}>
                {(source) => (
                  <TextLink href={source()}>
                    {new URL(source()).hostname} {icon(ExternalLink)}
                  </TextLink>
                )}
              </Show>
              <Show when={props.license}>{(lic) => <Badge>{lic()}</Badge>}</Show>
            </div>
          </Show>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
