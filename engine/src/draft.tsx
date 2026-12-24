/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, For, onCleanup, Show } from "solid-js";
import { History, RefreshCw, RotateCcw, X } from "lucide";
import { Button } from "./components/ui/Button";
import { Action, icon } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import { timeline } from "./logic/revision-diff";

const ghost = { "data-variant": "ghost", "data-size": "icon-sm" } as const;
const plural = (n: number, word: string) => n + " " + word + (n === 1 ? "" : "s");

/** What stands between the draft and the live scene, worst first. */
function problem(e: LayoutEditor) {
  const drafts = e.drafts();
  const unsaved = drafts.filter((d) => d.status === "error");
  if (unsaved.length)
    return {
      short: "Not saved",
      text: "The last changes are only in this tab.",
      fix: "Save again",
      run: () => unsaved.forEach((d) => d.retry()),
    };
  const stale = drafts.find((d) => d.stale !== null);
  if (stale)
    return {
      short: "r" + stale.stale + " is newer",
      text:
        "r" +
        stale.stale +
        " went live from another tab. Load it and repeat your changes. This draft is dropped.",
      fix: "Load r" + stale.stale,
      run: () => void stale.load(true),
    };
  const failed = drafts.find((d) => !d.snapshot && !d.loading);
  if (failed)
    return {
      short: "Not loaded",
      text: failed.error ?? "The scene could not be loaded.",
      fix: "Load again",
      run: () => void failed.load(),
    };
  const refused = drafts.find((d) => d.error);
  if (refused) return { short: "Not published", text: refused.error!, fix: "", run: () => {} };
  const credits = e.uncredited();
  if (credits)
    return {
      short: plural(credits, "credit") + " missing",
      text: plural(credits, "picture") + " can't go live until the credit is reviewed in Assets.",
      fix: "",
      run: () => {},
    };
  return null;
}

export function DraftChip(props: { editor: LayoutEditor; open: boolean; toggle: () => void }) {
  const e = props.editor;
  const count = createMemo(() => e.changes().length);
  const issue = createMemo(() => problem(e));
  const busy = () => e.drafts().some((d) => d.busy);
  const loading = () => e.drafts().some((d) => d.loading);
  const state = () =>
    issue() ? "problem" : busy() ? "busy" : count() ? "draft" : loading() ? "busy" : "live";
  const text = () => {
    if (issue()) return issue()!.short;
    if (busy()) return "Publishing…";
    if (count()) return plural(count(), "change");
    return loading() ? "Loading…" : "Live · r" + e.session(e.scene()).revision;
  };
  // A dropped connection usually comes back on its own.
  const online = () => e.drafts().forEach((d) => d.status === "error" && d.retry());
  window.addEventListener("online", online);
  onCleanup(() => window.removeEventListener("online", online));
  return (
    <span class="tb-group edit" data-state={state()}>
      <Action
        class="button draft-chip"
        data-variant="ghost"
        tip={
          e.drafts().some((d) => d.status === "syncing")
            ? "Saving the draft"
            : "What changed, and older versions"
        }
        aria-label={text()}
        aria-expanded={props.open ? "true" : "false"}
        onClick={props.toggle}
      >
        <span
          class="lo-dot"
          data-saving={e.drafts().some((d) => d.status === "syncing") ? "" : undefined}
        />
        <span role="status">{text()}</span>
      </Action>
      <Show when={issue()?.fix}>
        <Action {...ghost} tip={issue()!.fix} onClick={() => issue()?.run()}>
          {icon(RefreshCw)}
        </Action>
      </Show>
    </span>
  );
}

export function Publish(props: { editor: LayoutEditor }) {
  const e = props.editor;
  return (
    <Button
      class="button edit"
      data-variant={e.canPublish() ? "primary" : undefined}
      disabled={!e.canPublish()}
      onClick={() => void e.publish()}
    >
      Publish
    </Button>
  );
}

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
function when(date: number) {
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (days > 1) return day.format(date);
  return (days ? "Yesterday " : "") + time.format(date);
}

/** What goes live, what is in the way, and every version before it. */
export function DraftPanel(props: {
  editor: LayoutEditor;
  close: () => void;
  show: (id: string) => void;
}) {
  const e = props.editor;
  const changes = createMemo(() => e.changes());
  const issue = createMemo(() => problem(e));
  const rows = createMemo(() =>
    timeline(e.scene(), e.session(e.scene()).history, e.session("perspective").history),
  );
  const older = () => e.drafts().filter((d) => d.moreHistory && d.history.length);
  onCleanup(() => queueMicrotask(e.clearPeek));
  return (
    <aside class="draft-panel" aria-label="Draft">
      <header>
        <b>{changes().length ? "Goes live with Publish" : "Nothing to publish"}</b>
        <Show when={changes().length}>
          <Action {...ghost} tip="Back to live. Undo brings it back" onClick={e.discard}>
            {icon(RotateCcw)}
          </Action>
        </Show>
        <Action {...ghost} tip="Close" hint="Esc" onClick={props.close}>
          {icon(X)}
        </Action>
      </header>
      <Show when={issue()}>
        {(now) => (
          <div class="lo-alert" role="alert">
            {now().text}
            <Show when={now().fix}>
              <Button onClick={() => now().run()}>{now().fix}</Button>
            </Show>
          </div>
        )}
      </Show>
      <Show when={changes().length}>
        <ul class="draft-list">
          <For each={changes()}>
            {(change) => (
              <li>
                <Button
                  class="draft-row"
                  disabled={!change.id}
                  aria-pressed={change.id && e.selection() === change.id ? "true" : "false"}
                  onPointerEnter={() => e.setHovered(change.id)}
                  onPointerLeave={() => e.setHovered(null)}
                  onClick={() => change.id && props.show(change.id)}
                >
                  <span>{change.name}</span>
                  <small>{change.what}</small>
                </Button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <h3>
        {icon(History)} Versions
        <small>Point to compare, click to keep it</small>
      </h3>
      <ol class="draft-list draft-past">
        <For
          each={rows()}
          fallback={
            <li class="lo-empty">
              {e.drafts().some((d) => d.loading) ? "Loading…" : "No versions yet"}
            </li>
          }
        >
          {(row) => {
            const draft = () => e.session(row.key);
            const match = () => e.peek()?.key === row.key && e.peek()?.revision === row.revision;
            const pinned = () => match() && !!e.peek()?.pinned;
            return (
              <li data-peek={match() ? "" : undefined}>
                <Button
                  class="draft-row"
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
                    <b>r{row.revision}</b>
                    {row.key === "perspective" && " Perspective"}
                    <Show when={row.revision === draft().revision}>
                      <span class="badge" data-tone="accent">
                        Live
                      </span>
                    </Show>
                    <time datetime={new Date(row.date).toISOString()}>{when(row.date)}</time>
                  </span>
                  <small>
                    {row.description ??
                      (row.restoredFrom !== undefined
                        ? "Back to r" + row.restoredFrom
                        : row.summary)}
                  </small>
                </Button>
                <Show when={pinned()}>
                  <Button
                    ref={(node) => queueMicrotask(() => node.scrollIntoView({ block: "nearest" }))}
                    disabled={
                      !!e.gesture() || !draft().canRestore(row.revision, e.peek()?.snapshot ?? null)
                    }
                    onClick={() => void e.restore()}
                  >
                    Put r{row.revision} into the draft
                  </Button>
                </Show>
              </li>
            );
          }}
        </For>
      </ol>
      <Show when={older().length}>
        <Button data-variant="ghost" onClick={() => older().forEach((d) => void d.olderHistory())}>
          Older versions
        </Button>
      </Show>
    </aside>
  );
}
