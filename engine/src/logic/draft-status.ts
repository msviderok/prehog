import type { LayoutBackend, LayoutKey, Snapshot } from "../../../engine-bridge/layout";
import { equal, normalizeSnapshot } from "../../../engine-bridge/revision.ts";
import { validateSnapshot } from "../../../engine-bridge/layout-types.ts";
import type { DraftState } from "./layout-edit";

export const draftLabels: Record<DraftState, string> = {
  live: "Live matches draft",
  syncing: "Saving draft…",
  differs: "Draft differs from live",
  error: "Couldn't save draft",
};

type Step = { snapshot: Snapshot; order: number };
let sequence = 0;
export type Direction = "undo" | "redo";

export function historyTarget(scene: DraftSession, global: DraftSession, direction: Direction) {
  const target = scene.order(direction) > global.order(direction) ? scene : global;
  return target.order(direction) && !target.busy && !target.loading ? target : null;
}

type Confirm = { kind: "publish" };
type Clock = { set: typeof setTimeout; clear: typeof clearTimeout };

export class DraftSession {
  snapshot: Snapshot | null = null;
  live: Snapshot | null = null;
  revision = 0;
  status: DraftState = "live";
  stale: number | null = null;
  error: string | null = null;
  busy = false;
  loading = true;
  confirm: Confirm | null = null;
  history: Awaited<ReturnType<LayoutBackend["history"]>> = [];
  moreHistory = true;
  onCommit?: () => void;
  #undo: Step[] = [];
  #redo: Step[] = [];
  #version = 0;
  #saved: Snapshot | null = null;
  #before: Snapshot | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #saving = false;
  #due = false;

  readonly key: LayoutKey;
  #backend: LayoutBackend;
  #notify: () => void;
  #clock: Clock;

  constructor(
    key: LayoutKey,
    backend: LayoutBackend,
    notify: () => void,
    clock: Clock = {
      set: (fn, delay) => setTimeout(fn, delay),
      clear: (timer) => clearTimeout(timer),
    },
  ) {
    this.key = key;
    this.#backend = backend;
    this.#notify = notify;
    this.#clock = clock;
  }

  order(direction: Direction) {
    return (direction === "undo" ? this.#undo : this.#redo).at(-1)?.order ?? 0;
  }

  clearRedo() {
    this.#redo = [];
  }

  get canUndo() {
    return this.#undo.length > 0 && !this.busy;
  }
  get canRedo() {
    return this.#redo.length > 0 && !this.busy;
  }

  canRestore(revision: number, snapshot: Snapshot | null) {
    return (
      !!snapshot &&
      !!this.snapshot &&
      !this.loading &&
      !this.busy &&
      !this.#saving &&
      this.stale === null &&
      (this.status === "live" || this.status === "differs") &&
      revision >= 1 &&
      revision <= this.revision &&
      !validateSnapshot(this.key, snapshot, true) &&
      !equal(normalizeSnapshot(snapshot), this.snapshot)
    );
  }

  async restore(revision: number, snapshot: Snapshot) {
    const next = normalizeSnapshot(snapshot);
    if (!this.snapshot || !this.canRestore(revision, next)) return false;
    this.commit();
    this.busy = true;
    this.confirm = null;
    this.error = null;
    this.#notify();
    try {
      // Check both versions in the same transaction. A rejected restore must
      // leave the current snapshot and its undo/redo history intact.
      const { version } = await this.#backend.saveDraft(
        this.key,
        next,
        this.#version,
        this.revision,
      );
      this.#version = version;
      this.#record(this.snapshot);
      this.#saved = this.snapshot = next;
      this.#settle();
      return true;
    } catch (error) {
      await this.#failure(error);
      return false;
    } finally {
      this.busy = false;
      this.#notify();
    }
  }

  async load(discard = false) {
    this.loading = true;
    this.error = null;
    this.confirm = null;
    this.#notify();
    try {
      const [live, state, history] = await Promise.all([
        this.#backend.live(this.key),
        this.#backend.state(this.key),
        this.#backend.history(this.key),
      ]);
      // A publish may land between the two queries. Use the head of the fetched snapshot.
      this.revision = live?.revision ?? 0;
      this.history = history;
      this.moreHistory = history.length >= 30;
      this.live = live?.snapshot ?? null;
      this.#version = state.draft?.version ?? 0;
      this.#saved = state.draft?.snapshot ?? this.live;
      this.snapshot = discard ? this.live : this.#saved;
      this.stale = null;
      this.#undo = [];
      this.#redo = [];
      this.#before = null;
      this.#settle();
      if (discard && this.snapshot && !equal(this.snapshot, this.#saved)) this.#schedule();
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error);
    } finally {
      this.loading = false;
      this.#notify();
    }
  }

  async olderHistory() {
    const last = this.history.at(-1);
    if (!last || !this.moreHistory || this.busy) return;
    try {
      const rows = await this.#backend.history(this.key, last.revision);
      this.history = [
        ...this.history,
        ...rows.filter((row) => !this.history.some(({ revision }) => revision === row.revision)),
      ];
      this.moreHistory = rows.length >= 30;
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error);
    }
    this.#notify();
  }

  change(next: Snapshot) {
    if (!this.snapshot || this.busy || this.loading || equal(next, this.snapshot)) return;
    this.#before ??= this.snapshot;
    this.snapshot = next;
    this.confirm = null;
    this.#schedule();
  }

  commit(next?: Snapshot) {
    if (next) this.change(next);
    const previous = this.#before;
    this.#before = null;
    if (!previous || !this.snapshot || equal(previous, this.snapshot)) return;
    this.#record(previous);
    this.#notify();
  }

  #record(previous: Snapshot) {
    this.#pushUndo(previous);
    this.onCommit?.();
    this.#redo = [];
  }

  #pushUndo(snapshot: Snapshot) {
    this.#undo.push({ snapshot, order: ++sequence });
    if (this.#undo.length > 100) this.#undo.shift();
  }

  undo() {
    if (this.busy || !this.snapshot) return;
    this.commit();
    const previous = this.#undo.pop();
    if (!previous) return;
    this.#redo.push({ snapshot: this.snapshot, order: ++sequence });
    this.snapshot = previous.snapshot;
    this.confirm = null;
    this.#schedule();
  }

  redo() {
    if (this.busy || !this.snapshot) return;
    const next = this.#redo.pop();
    if (!next) return;
    this.#pushUndo(this.snapshot);
    this.snapshot = next.snapshot;
    this.confirm = null;
    this.#schedule();
  }

  setConfirm(confirm: Confirm | null) {
    this.confirm = confirm;
    this.#notify();
  }

  #settle() {
    this.status = this.snapshot && !equal(this.snapshot, this.live) ? "differs" : "live";
  }

  #schedule() {
    this.#clock.clear(this.#timer);
    this.#due = false;
    this.status = "syncing";
    this.#timer = this.#clock.set(() => {
      this.#timer = undefined;
      this.#due = true;
      void this.#save();
    }, 600);
    this.#notify();
  }

  retry() {
    this.#schedule();
  }

  async #save() {
    if (this.#saving || !this.#due || !this.snapshot) return;
    const snapshot = this.snapshot;
    this.#due = false;
    if (equal(snapshot, this.#saved)) {
      this.#settle();
      this.#notify();
      return;
    }
    this.#saving = true;
    try {
      const { version } = await this.#backend.saveDraft(this.key, snapshot, this.#version);
      this.#version = version;
      this.#saved = snapshot;
      if (equal(snapshot, this.snapshot) && !this.#timer) this.#settle();
    } catch {
      if (!this.#timer && !this.#due) this.status = "error";
    } finally {
      this.#saving = false;
      this.#notify();
      if (this.#due) void this.#save();
    }
  }

  async #failure(error: unknown) {
    try {
      const { head } = await this.#backend.state(this.key);
      if (head !== this.revision) this.stale = head;
    } catch {
      // Keep the original failure if fetching the head also fails.
    }
    if (this.stale === null) this.error = error instanceof Error ? error.message : String(error);
  }

  async confirmChange(description?: string) {
    const confirm = this.confirm;
    if (!confirm || this.loading || this.busy || this.stale !== null || this.status === "syncing")
      return;
    if (this.status !== "differs" || !this.snapshot || validateSnapshot(this.key, this.snapshot))
      return;
    this.busy = true;
    this.confirm = null;
    this.error = null;
    this.#notify();
    let revision: number;
    try {
      revision = await this.#backend.publish(
        this.key,
        this.#version,
        this.revision,
        description?.trim() || undefined,
      );
    } catch (error) {
      await this.#failure(error);
      this.busy = false;
      this.#notify();
      return;
    }
    this.revision = revision;
    this.live = this.snapshot;
    this.#settle();
    try {
      this.history = await this.#backend.history(this.key);
      this.moreHistory = this.history.length >= 30;
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error);
    } finally {
      this.busy = false;
      this.#notify();
    }
  }
}
