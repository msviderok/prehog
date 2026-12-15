import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { isBundledFloor } from "../../engine-bridge/bundled-floor";
import {
  historyPageSize,
  maxFloorBytes,
  sameDraft,
  type DraftInput,
  type HistoryRow,
  type PublishingMethod,
  type PublishingOperations,
  type PublishingState,
  type Draft,
} from "../../engine-bridge/publishing";
import { deriveCredit, inheritedReview, publishingEligible, readReview, reviewKey, reviewPrefix, type Evidence } from "./credits";
import { type Asset, request } from "./library-data";
import type { Material } from "../../engine-bridge";
import { Button } from "./components/ui/Button";
import { visibleItems } from "./library-geometry";

export function publishingBridge(send: (request: object) => void) {
  let counter = 0;
  const pending = new Map<number, (result: { error?: string; result?: unknown }) => void>();
  function call<M extends PublishingMethod>(method: M, args: PublishingOperations[M]["args"]) {
    return new Promise<PublishingOperations[M]["result"]>((resolve, reject) => {
      const id = ++counter;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error("Publishing request timed out. Reopen Publishing to check its status."));
      }, method === "save" ? 10 * 60_000 : 30_000);
      pending.set(id, ({ error, result }) => {
        clearTimeout(timeout);
        pending.delete(id);
        if (error) reject(new Error(error));
        else resolve(result as PublishingOperations[M]["result"]);
      });
      send({ type: "publishing.request", id, method, args });
    });
  }
  function receive(data: { type?: string; id: number; error?: string; result?: unknown }) {
    if (data?.type === "publishing.response") pending.get(data.id)?.(data);
  }
  function reset() {
    for (const done of pending.values()) done({ error: "Publishing unavailable." });
  }
  onCleanup(reset);
  return { call, receive, reset };
}

async function reviewedInput(material: Material, asset: Asset | undefined, signal: AbortSignal): Promise<DraftInput> {
  if (isBundledFloor(material.name)) return { material };
  if (!asset?.pack || !asset.image) throw new Error("Review credits before publishing.");
  const { pack, image } = asset;
  const evidence = await request<Evidence>("evidence", { pack: pack.id }, signal);
  const review = inheritedReview(
    readReview(localStorage.getItem(reviewKey(pack.id, image.sha256))),
    readReview(localStorage.getItem(reviewKey(pack.id))),
  );
  const credit = deriveCredit(asset, material, evidence, review);
  if (!credit || !credit.source || !publishingEligible(credit, evidence)) {
    throw new Error("Review credits before publishing.");
  }
  return {
    material,
    credit: {
      packId: pack.id, pack: credit.pack, image: credit.image, originalHash: image.sha256,
      width: image.width, height: image.height, source: credit.source, creator: credit.creator,
      license: credit.license, ...(credit.licenseLink && { licenseLink: credit.licenseLink }),
      attribution: credit.attribution, evidence: evidence.revision, confirmed: true,
      ...(asset.crop && { crop: asset.crop }),
    },
  };
}

async function selectedBytes(asset: Asset, signal: AbortSignal) {
  const response = await fetch(asset.original, { signal, mode: "same-origin" });
  if (!response.ok || !response.body) throw new Error("Selected image unavailable.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > maxFloorBytes) {
      await reader.cancel();
      throw new Error("Select an image up to 3 MiB.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes.buffer;
}

const rowHeight = 38;
const historyHeight = 190;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const date = (value: number) => dateFormat.format(value);
type Confirmation = { method: "publish"; version: number; head: number } |
  { method: "rollback"; revision: number; head: number };

export function PublishingPanel(props: {
  bridge: ReturnType<typeof publishingBridge>;
  material: Material;
  asset?: Asset;
  label: string;
  failed: boolean;
  load: (draft: Draft) => void;
}) {
  const [state, setState] = createSignal<PublishingState>();
  const [review, setReview] = createSignal<DraftInput>();
  const [status, setStatus] = createSignal("");
  const [access, setAccess] = createSignal("");
  const [pending, setPending] = createSignal("");
  const [proofError, setProofError] = createSignal("");
  const [confirmation, setConfirmation] = createSignal<Confirmation>();
  const [rows, setRows] = createSignal<HistoryRow[]>([]);
  const [scroll, setScroll] = createSignal(0);
  const [hasMore, setHasMore] = createSignal(false);
  const [reviewTick, refreshReview] = createSignal(0);
  const abort = new AbortController();
  let readingHistory = false;
  let historyGeneration = 0;
  let historyHead: number | undefined;
  let historyView: HTMLDivElement | undefined;
  let confirmTrigger: HTMLElement | undefined;

  const active = () => !abort.signal.aborted;
  const message = (error: unknown) => error instanceof Error ? error.message : "Publishing unavailable.";
  const draft = () => state()?.draft;
  const busy = () => !!pending() || !!confirmation();
  const currentDraft = () => {
    const input = review(), saved = draft();
    return !!input && !!saved && sameDraft(input, saved);
  };
  const saveReason = () => props.failed ? "Selected image unavailable." :
    !review() ? proofError() || "Checking credits…" :
    review()?.credit && !state()?.uploadConfigured ? "UploadThing is not configured." : "";
  const publishReason = () => !draft() ? "Save a draft to publish." :
    !review() ? proofError() || "Checking credits…" :
    !currentDraft() ? "Save the current material and credits before publishing." : "";
  const view = () => visibleItems(rows().length, 1, rowHeight, scroll(), historyHeight);

  async function refresh() {
    try {
      const next = await props.bridge.call("state", {});
      if (!active()) return;
      const reloadHistory = historyHead !== next.head;
      setAccess("");
      setState(next);
      if (reloadHistory) {
        const generation = ++historyGeneration;
        const history = await props.bridge.call("history", {});
        if (!active() || generation !== historyGeneration) return;
        historyHead = next.head;
        setRows(history);
        setHasMore(history.length === historyPageSize);
        if (historyView) historyView.scrollTop = 0;
        setScroll(0);
      }
    } catch (error) {
      if (active()) setAccess(message(error));
    }
  }

  async function loadMore() {
    const before = rows().at(-1)?.revision;
    if (!before || !hasMore() || readingHistory) return;
    readingHistory = true;
    const generation = historyGeneration;
    try {
      const page = await props.bridge.call("history", { before });
      if (!active() || generation !== historyGeneration) return;
      setRows((items) => [...items, ...page]);
      setHasMore(page.length === historyPageSize);
    } catch (error) {
      if (active()) setStatus(message(error));
    } finally {
      readingHistory = false;
    }
  }

  function readCurrent(signal: AbortSignal) {
    return reviewedInput(props.material, props.asset, signal);
  }

  async function verifyCurrent() {
    try {
      const input = await readCurrent(abort.signal);
      if (active()) setReview(input);
      return input;
    } catch (error) {
      if (active()) {
        setReview(undefined);
        setProofError(message(error));
      }
      throw error;
    }
  }

  createEffect(() => [reviewTick(), props.material, props.asset] as const, () => {
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    setReview(undefined);
    setProofError("");
    void readCurrent(controller.signal).then((input) => {
      if (!controller.signal.aborted) setReview(input);
    }, (error) => {
      if (!controller.signal.aborted) setProofError(message(error));
    });
  });

  function storageChanged(event: StorageEvent) {
    if (!event.key || event.key.startsWith(reviewPrefix)) refreshReview((tick) => tick + 1);
  }
  window.addEventListener("storage", storageChanged);
  onCleanup(() => {
    abort.abort();
    window.removeEventListener("storage", storageChanged);
  });
  void refresh();

  async function run(label: string, task: () => Promise<string>) {
    if (pending()) return;
    setPending(label);
    setStatus("");
    try {
      setStatus(await task());
    } catch (error) {
      if (active()) setStatus(message(error));
    } finally {
      if (active()) {
        await refresh();
        setPending("");
      }
    }
  }

  function save() {
    const expectedDraft = draft()?.version ?? 0;
    const asset = props.asset;
    void run("Saving draft…", async () => {
      const input = await verifyCurrent();
      const bytes = input.credit && asset ? await selectedBytes(asset, abort.signal) : undefined;
      abort.signal.throwIfAborted();
      await props.bridge.call("save", { input, expectedDraft, ...(bytes && { bytes }) });
      return "Draft saved.";
    });
  }

  function load() {
    const version = draft()?.version;
    if (!version) return;
    void run("Loading draft…", async () => {
      const loaded = await props.bridge.call("load", { version });
      if (active()) props.load(loaded);
      return "Draft loaded.";
    });
  }

  function ask(value: Confirmation, trigger: HTMLElement) {
    confirmTrigger = trigger;
    setConfirmation(value);
    queueMicrotask(() => document.querySelector<HTMLButtonElement>(".pub [data-cancel]")?.focus());
  }

  function cancel() {
    setConfirmation(undefined);
    queueMicrotask(() => confirmTrigger?.focus());
  }

  function confirmationText(value: Confirmation) {
    return value.method === "publish" ? "Publish saved draft?" : `Roll back to revision ${value.revision}?`;
  }

  function confirm(value: Confirmation) {
    const label = value.method === "publish" ? "Publishing…" : "Rolling back…";
    void run(label, async () => {
      if (value.method === "publish") {
        const input = await verifyCurrent();
        abort.signal.throwIfAborted();
        const revision = await props.bridge.call("publish", {
          input, expectedDraft: value.version, expectedHead: value.head, confirmed: true,
        });
        return "Published as revision " + revision + ".";
      }
      const revision = await props.bridge.call("rollback", {
        revision: value.revision, expectedHead: value.head, confirmed: true,
      });
      return "Restored as revision " + revision + ".";
    });
    setConfirmation(undefined);
    queueMicrotask(() => document.querySelector<HTMLElement>(".pub [role=status]")?.focus());
  }

  return (
    <div class="pub">
      <div class="pub-row">
        <strong>Personal hall</strong>
        <small>{state() ? (state()!.head ? "Revision " + state()!.head : "Original") : ""}</small>
      </div>
      <p>{props.label} · {props.material.tile} px · {props.material.opacity}% · {props.material.hue}°</p>
      <Show when={review()?.credit}>
        {(credit) => <p><small>{credit().pack} · {credit().creator} · {credit().license}<br />{credit().attribution}</small></p>}
      </Show>
      <div class="pub-row">
        <Button disabled={!state() || !!access() || busy() || !!saveReason()} onClick={save}>Save draft</Button>
        <Button disabled={!draft() || !!access() || busy()} onClick={load}>Load draft</Button>
        <Button disabled={!state() || !!access() || busy() || !!publishReason()}
          onClick={(event) => ask({ method: "publish", version: draft()!.version, head: state()!.head }, event.currentTarget)}>
          Publish
        </Button>
      </div>
      <Show when={confirmation()}>
        {(choice) => <div class="pub-row" onKeyDown={(event) => {
          if (event.key === "Escape") { event.stopPropagation(); cancel(); }
        }}>
          <strong>{confirmationText(choice())}</strong>
          <Button data-cancel onClick={cancel}>Cancel</Button>
          <Button onClick={() => confirm(choice())}>Confirm</Button>
        </div>}
      </Show>
      <p role="status" tabindex={-1}>{pending() || access() || status() ||
        (state() ? saveReason() || publishReason() || `Draft saved ${date(draft()!.updatedAt)}.` : "Loading publishing…")}</p>
      <strong>Revision history</strong>
      <Show when={rows().length > 0} fallback={<p>{state() && !access() ? "No published revisions." : ""}</p>}>
        <div class="pub-history" role="region" aria-label="Revision history" tabindex={0}
          ref={historyView} style={{ "max-height": historyHeight + "px" }}
          onScroll={(event) => {
            const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
            setScroll(scrollTop);
            if (scrollHeight - scrollTop - clientHeight <= 2 * rowHeight) void loadMore();
          }}>
          <div style={{ height: rows().length * rowHeight + "px", position: "relative" }}>
            <For each={rows().slice(view().start, view().end)}>
              {(row, index) => (
                <div class="pub-row" style={{ position: "absolute", inset: `${(view().start + index()) * rowHeight}px 2px auto`, height: rowHeight + "px" }}>
                  <strong>Revision {row.revision}</strong>
                  <small title={row.restoredFrom ? "Restored from revision " + row.restoredFrom : undefined}>{date(row.date)}</small>
                  <Button disabled={row.revision === state()?.head || busy() || !!access()}
                    aria-label={"Roll back to revision " + row.revision}
                    onClick={(event) => ask({ method: "rollback", revision: row.revision, head: state()!.head }, event.currentTarget)}>
                    Roll back
                  </Button>
                </div>
              )}
            </For>
          </div>
        </div>
      </Show>
    </div>
  );
}
