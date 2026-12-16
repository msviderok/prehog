import { createSignal, onCleanup } from "solid-js";
import { original, validMaterial, type Material } from "../../engine-bridge";
import type { HallApi } from "../../engine-bridge/hall";
import {
  maxFloorBytes,
  type DraftInput,
  type HistoryRow,
  type PublishingState,
} from "../../engine-bridge/publishing";
import { isBundledFloor } from "../../engine-bridge/bundled-floor";
import {
  deriveCredit,
  inheritedReview,
  publishingEligible,
  readReview,
  reviewKey,
  completeReview,
  type Evidence,
} from "./credits";
import { type Asset, request } from "./library-data";
import * as sync from "./logic/draft-sync";
import { attributionFor, pickableLicenses } from "./logic/attribution";
async function reviewedInput(
  material: Material,
  asset: Asset | undefined,
  signal: AbortSignal,
): Promise<DraftInput> {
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
      packId: pack.id,
      pack: credit.pack,
      image: credit.image,
      originalHash: image.sha256,
      width: image.width,
      height: image.height,
      source: credit.source,
      creator: credit.creator,
      license: credit.license,
      ...(credit.licenseLink && { licenseLink: credit.licenseLink }),
      attribution: credit.attribution,
      evidence: evidence.revision,
      confirmed: true,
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

const localKey = "prehog.engine.draft.v1",
  revisionKey = "prehog.engine.revisions.v1";
function readLocal() {
  try {
    const value = JSON.parse(localStorage.getItem(localKey) ?? "null");
    if (validMaterial(value?.material) && Number.isFinite(value.savedAt))
      return value as { material: Material; savedAt: number };
  } catch {}
  return null;
}
export function publishing(
  hall: HallApi | null,
  lookup: (name: string) => Asset | undefined,
  show: (m: Material) => void,
  catalog: Promise<void>,
) {
  const api = hall?.publishing;
  const [state, setState] = createSignal<PublishingState>();
  const [rows, setRows] = createSignal<HistoryRow[]>([]);
  const [map, setMap] = createSignal(sync.readRevisionMap(localStorage.getItem(revisionKey)));
  const [draft, setDraft] = createSignal(sync.initialSync(original, null));
  const [busy, setBusy] = createSignal(false);
  const [tick, setTick] = createSignal(0);
  const [missing, setMissing] = createSignal("");
  const kept = () => draft().kept;
  const asset = () => lookup(kept().name);
  const head = () => state()?.head;
  const live = () => (head() === 0 ? original : (map()[String(head())]?.material ?? null));
  function review() {
    tick();
    const a = asset();
    return a?.pack && a.image
      ? inheritedReview(
          readReview(localStorage.getItem(reviewKey(a.pack.id, a.image.sha256))),
          readReview(localStorage.getItem(reviewKey(a.pack.id))),
        )
      : undefined;
  }
  function needs() {
    const r = review();
    return !isBundledFloor(kept().name) && (!r || !completeReview(r) || missing() === kept().name);
  }
  const status = () => (!api || needs() ? "differs" : sync.draftStatus(draft(), live()));
  const label = () =>
    !api
      ? "Local draft"
      : needs()
        ? "Draft · needs license"
        : {
            syncing: "Syncing draft…",
            differs: "Draft · not live",
            live: "Live · rev " + head(),
            error: "Draft not saved · " + draft().error,
          }[status()];
  const abort = new AbortController();
  const { signal } = abort;
  let timer: ReturnType<typeof setTimeout> | undefined,
    running: Promise<void> | undefined,
    changed = false;
  onCleanup(() => {
    clearTimeout(timer);
    abort.abort();
  });
  function fail(error: unknown) {
    if (signal.aborted) return;
    const message = error instanceof Error ? error.message : String(error);
    if (message === "Review credits before publishing.") setMissing(kept().name);
    else setDraft((s) => sync.syncFailed(s, message));
  }
  async function load() {
    const remote = await api?.state({});
    if (signal.aborted) return;
    setState(remote);
    if (api)
      void api
        .history({})
        .then((data) => setRows(data))
        .catch(fail);
    if (changed) return;
    const local = readLocal();
    if (local && local.savedAt > (remote?.draft?.updatedAt ?? 0)) {
      // Local imports need the catalog and any saved tile registration first.
      if (!isBundledFloor(local.material.name)) await catalog;
      if (changed || signal.aborted) return;
      setDraft(sync.initialSync(local.material, null));
      show(local.material);
      queueMicrotask(schedule);
      return;
    }
    const material =
      remote?.draft && api
        ? (await api.load({ version: remote.draft.version })).material
        : original;
    if (!changed && !signal.aborted) {
      setDraft(sync.initialSync(material, material));
      show(material);
    }
  }
  const ready = load().catch(fail);
  function schedule() {
    clearTimeout(timer);
    if (!api || signal.aborted || needs()) return;
    setDraft((s) => sync.keep(s, s.kept));
    timer = setTimeout(() => void flush(), sync.syncDelay);
  }
  function keep(material: Material) {
    changed = true;
    setDraft((s) => sync.keep(s, material));
    try {
      localStorage.setItem(localKey, JSON.stringify({ material, savedAt: Date.now() }));
    } catch (e) {
      fail(e);
      return;
    }
    queueMicrotask(schedule);
  }
  async function save() {
    if (!api || needs() || signal.aborted) return;
    const sent = kept(),
      a = asset();
    setDraft(sync.startSync);
    try {
      const input = await reviewedInput(sent, a, signal);
      const bytes = input.credit && a ? await selectedBytes(a, signal) : undefined;
      signal.throwIfAborted();
      const saved = await api.save({
        input,
        expectedDraft: state()?.draft?.version ?? 0,
        ...(bytes && { bytes }),
      });
      setState((s) => s && { ...s, draft: saved });
      setDraft((s) => sync.syncDone(s, sent));
    } catch (e) {
      if (sync.sameMaterial(sent, kept())) fail(e);
    }
  }
  async function flush() {
    clearTimeout(timer);
    await ready;
    if (running) await running;
    if (draft().phase === "waiting" && !running) {
      running = save().finally(() => {
        running = undefined;
      });
      await running;
    }
  }
  async function license(value: string) {
    const a = asset(),
      pack = a?.pack,
      l = pickableLicenses.find((x) => x === value);
    if (!pack || !a.image || !l) return;
    try {
      const evidence = await request<Evidence>("evidence", { pack: pack.id }, signal);
      if (!pack.creator) throw new Error("Creator unavailable.");
      localStorage.setItem(
        reviewKey(pack.id),
        JSON.stringify({
          creator: pack.creator,
          license: l,
          attribution: attributionFor(l, a.image.file.split("/").pop()!, pack.creator),
          evidence: evidence.revision,
        }),
      );
      setMissing("");
      setTick((n) => n + 1);
      if (a === asset()) {
        await Promise.resolve();
        schedule();
        await flush();
      }
    } catch (e) {
      fail(e);
    }
  }
  async function publish(revision?: number) {
    if (!api || busy() || (revision === undefined && (needs() || status() === "live"))) return;
    setBusy(true);
    try {
      await ready;
      if (revision === undefined) {
        if (!state()?.draft || draft().phase === "error") schedule();
        do {
          await flush();
        } while (draft().phase === "waiting" && !needs() && !signal.aborted);
        if (needs() || draft().phase !== "idle") return;
      }
      const fresh = await api.state({});
      const material = kept(),
        a = asset();
      const entry = revision === undefined ? { material, pack: a?.pack?.id } : map()[revision];
      signal.throwIfAborted();
      const next =
        revision === undefined
          ? await api.publish({
              input: await reviewedInput(material, a, signal),
              expectedDraft: fresh.draft?.version ?? 0,
              expectedHead: fresh.head,
              confirmed: true,
            })
          : await api.rollback({ revision, expectedHead: fresh.head, confirmed: true });
      if (entry) {
        const updated = sync.recordRevision(map(), next, entry);
        setMap(updated);
        localStorage.setItem(revisionKey, JSON.stringify(updated));
      }
      setState({ ...fresh, head: next });
      setRows(await api.history({}));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return {
    kept,
    keep,
    status,
    label,
    needs,
    license,
    review,
    rows,
    head,
    busy,
    publish,
    lookupRevision: (n: number) => map()[n],
    plus: () => !!live() && !!asset()?.pack && map()[String(head())]?.pack !== asset()?.pack?.id,
  };
}
