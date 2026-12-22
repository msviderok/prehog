/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, For, Show } from "solid-js";
import type { LayoutKey } from "../../engine-bridge/layout";
import { Button } from "./components/ui/Button";
import { Segments } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import { type DraftSession } from "./logic/draft-status";
import { scope, timeline, type Filter } from "./logic/revision-diff";

function scopeName(key: LayoutKey) {
  return key === "perspective"
    ? "Global · Perspective"
    : "Scene · " + key[0]!.toUpperCase() + key.slice(1);
}
function ready(draft: DraftSession) {
  return draft.status === "differs" && !draft.busy && !draft.loading && draft.stale === null;
}

export function Publish(props: { editor: LayoutEditor }) {
  const e = props.editor;
  const target = () => (ready(e.active()) ? e.active() : e.drafts().find(ready));
  const pending = (draft: DraftSession) => {
    const snapshot = draft.snapshot;
    return snapshot && "scene" in snapshot
      ? snapshot.elements.filter(
          (a) => a.kind === "asset" && a.upload && !a.upload.credit.confirmed,
        ).length
      : 0;
  };
  const blocked = () => {
    const draft = target();
    return draft ? pending(draft) : 0;
  };
  const publishing = () => e.drafts().some((d) => d.busy);
  return (
    <Button
      class="button lo-publish-trigger"
      data-variant="primary"
      disabled={!target() || blocked() > 0 || !!e.gesture()}
      title={
        blocked() > 0
          ? `${blocked() === 1 ? "One asset needs" : blocked() + " assets need"} credit review before publishing.`
          : undefined
      }
      onClick={() => {
        const draft = target();
        if (!draft || pending(draft) > 0) return;
        draft.setConfirm({ kind: "publish" });
        void draft.confirmChange();
      }}
    >
      {publishing() ? "Publishing…" : "Publish"}
    </Button>
  );
}

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
export function Revisions(props: { editor: LayoutEditor }) {
  const e = props.editor;
  const [filter, setFilter] = createSignal<Filter>("All");
  const local = createMemo(() => e.session(e.scene()).history);
  const global = createMemo(() => e.session("perspective").history);
  const rows = createMemo(() => timeline(e.scene(), local(), global(), filter()));
  const more = () =>
    e
      .drafts()
      .filter(
        (s) =>
          s.moreHistory && s.history.length && (filter() === "All" || filter() === scope(s.key)),
      );
  return (
    <div class="lo-revisions">
      <div class="dock-head">
        <Button
          class="sect"
          aria-expanded={e.revisionOpen() ? "true" : "false"}
          onClick={() => {
            e.setRevisionOpen(!e.revisionOpen());
            if (!e.revisionOpen()) e.clearPeek();
          }}
        >
          {e.revisionOpen() ? "▾" : "▸"} Revisions
        </Button>
        <Button
          title={e.revisionsRight() ? "Move revisions left" : "Move revisions right"}
          onClick={() => e.setRevisionsRight(!e.revisionsRight())}
        >
          {e.revisionsRight() ? "←" : "→"}
        </Button>
      </div>
      <Show when={e.revisionOpen()}>
        <Segments label="Revision scope" value={filter()}>
          <For each={["All", "Scene", "Global"] as const}>
            {(value) => (
              <Button
                aria-pressed={filter() === value ? "true" : "false"}
                onClick={() => {
                  e.clearPeek();
                  setFilter(value);
                }}
              >
                {value}
              </Button>
            )}
          </For>
        </Segments>
        <div class="secin">
          <For each={e.drafts()}>
            {(session) => {
              const draft = () => e.session(session.key);
              return (
                <Show when={draft().status === "error" || draft().stale !== null || draft().error}>
                  <div class="lo-alert" role="alert">
                    <b>{scopeName(session.key)}</b>
                    <Show when={draft().status === "error"}>
                      Your edits are only in this tab. Check your connection.
                      <Button onClick={() => draft().retry()}>Retry save</Button>
                    </Show>
                    <Show when={draft().stale !== null}>
                      Rev {draft().stale} was published from another tab. Load it, then reapply your
                      changes.
                    </Show>
                    {draft().error}
                    <Show when={draft().stale !== null || !draft().snapshot}>
                      <Button
                        disabled={draft().loading || draft().busy || draft().status === "syncing"}
                        onClick={() => void draft().load(draft().stale !== null)}
                      >
                        Load live
                      </Button>
                    </Show>
                  </div>
                </Show>
              );
            }}
          </For>
          <ol class="lo-hist">
            <For
              each={rows()}
              fallback={
                <li>
                  {e.drafts().some((s) => s.loading) ? "Loading revisions…" : "No revisions yet"}
                </li>
              }
            >
              {(row) => {
                const draft = () => e.session(row.key);
                const match = () =>
                  e.peek()?.key === row.key && e.peek()?.revision === row.revision;
                const pinned = () => match() && e.peek()?.pinned;
                return (
                  <li data-peek={match() ? "true" : undefined}>
                    <Button
                      class="lo-hrow"
                      style={{ width: "100%" }}
                      aria-pressed={pinned() ? "true" : "false"}
                      onPointerEnter={(event) => {
                        if (event.pointerType !== "touch") e.peekRevision(row.key, row.revision);
                      }}
                      onPointerLeave={() => {
                        if (match() && !pinned()) e.clearPeek();
                      }}
                      onClick={() => e.peekRevision(row.key, row.revision, true)}
                    >
                      <span>
                        <b>
                          {scope(row.key)} r{row.revision}
                        </b>
                        {row.revision === draft().revision && <span class="lo-pill">Live</span>}
                        <time datetime={new Date(row.date).toISOString()}>
                          {date.format(row.date)}
                        </time>
                      </span>
                      {row.description}
                      <small>
                        {row.restoredFrom !== undefined ? "From r" + row.restoredFrom + " · " : ""}
                        {row.summary}
                      </small>
                    </Button>
                    <Show when={pinned()}>
                      <Button
                        ref={(node) =>
                          queueMicrotask(() => node.scrollIntoView({ block: "nearest" }))
                        }
                        disabled={
                          !!e.gesture() ||
                          !draft().canRestore(row.revision, e.peek()?.snapshot ?? null)
                        }
                        onClick={e.restore}
                      >
                        Restore {scope(row.key)} draft
                      </Button>
                    </Show>
                  </li>
                );
              }}
            </For>
          </ol>
          <Show when={more().length}>
            <Button onClick={() => more().forEach((s) => void s.olderHistory())}>
              Older revisions
            </Button>
          </Show>
        </div>
      </Show>
    </div>
  );
}
