import type { LayoutBackend, LayoutKey, Snapshot } from "../../../engine-bridge/layout";
import { validateSnapshot } from "../../../engine-bridge/layout-types.ts";
import { equal } from "../../../engine-bridge/revision.ts";
import { stepBetween, type Step } from "./history.ts";

const pause = 500;
const again = 5000;
const text = (error: unknown) =>
  String((error as { data?: unknown })?.data ?? (error instanceof Error ? error.message : error));

/** One scene, or the perspective, while it is edited. What changes goes live by itself. */
export class LiveSession {
  snapshot: Snapshot | null = null;
  error: string | null = null;
  ready: Promise<void>;
  /** The game shows this instead of what it loaded. */
  edited = false;
  readonly key: LayoutKey;
  #backend: LayoutBackend;
  #notify: () => void;
  #record: (step: Step) => void;
  #saved: Snapshot | null = null;
  #before: Snapshot | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #sending: Promise<void> | undefined;

  constructor(
    key: LayoutKey,
    backend: LayoutBackend,
    notify: () => void,
    record: (step: Step) => void,
  ) {
    this.key = key;
    this.#backend = backend;
    this.#notify = notify;
    this.#record = record;
    this.ready = this.#load();
  }

  async #load() {
    try {
      this.snapshot = this.#saved = await this.#backend.live(this.key);
      this.error = this.snapshot ? null : "Nothing is live here yet.";
    } catch (error) {
      this.error = text(error);
    }
    this.#notify();
  }

  get unsaved() {
    return !equal(this.snapshot, this.#saved);
  }

  /** Part of a longer change, e.g. one of many nudges. `commit` makes it one step. */
  change(next: Snapshot) {
    if (!this.snapshot || equal(next, this.snapshot)) return;
    this.#before ??= this.snapshot;
    this.replace(next);
  }

  commit(next?: Snapshot) {
    if (next) this.change(next);
    const before = this.#before;
    this.#before = null;
    const step = before && this.snapshot && stepBetween(this.key, before, this.snapshot);
    if (step) this.#record(step);
  }

  /** Without a step in the history. */
  replace(next: Snapshot) {
    this.snapshot = next;
    this.edited = true;
    this.#schedule(pause);
    this.#notify();
  }

  retry() {
    if (this.snapshot) return this.flush();
    return (this.ready = this.#load());
  }

  flush(): Promise<void> {
    clearTimeout(this.#timer);
    return (this.#sending ??= this.#send().finally(() => (this.#sending = undefined)));
  }

  #schedule(delay: number) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.flush(), delay);
  }

  async #send() {
    while (this.snapshot && this.unsaved) {
      const { snapshot } = this;
      try {
        const problem = validateSnapshot(this.key, snapshot);
        if (problem) throw new Error(problem);
        await this.#backend.save(this.key, snapshot);
        this.#saved = snapshot;
        this.error = null;
      } catch (error) {
        this.error = text(error);
        this.#schedule(again);
        break;
      }
    }
    this.#notify();
  }
}
