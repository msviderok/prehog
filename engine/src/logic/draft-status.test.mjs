import assert from "node:assert/strict";
import { scenes } from "../../../engine-bridge/layout-types.ts";
import { DraftSession, historyTarget } from "./draft-status.ts";

const { test } = process.env.VITEST ? await import("vite-plus/test") : await import("node:test");
const original = (scene) => ({
  scene,
  floor: { left: 0, right: 100, top: 0, bottom: 100 },
  spawn: { x: 0, y: 0 },
  elements: [],
});
const edit = (scene, x) => ({ ...original(scene), spawn: { x, y: 0 } });

function harness() {
  let now = 0;
  const timers = new Map();
  let nextTimer = 0;
  const clock = {
    set(fn, delay) {
      timers.set(++nextTimer, { fn, time: now + delay });
      return nextTimer;
    },
    clear(id) {
      timers.delete(id);
    },
  };
  async function advance(ms) {
    now += ms;
    for (const [id, timer] of timers) {
      if (timer.time > now) continue;
      timers.delete(id);
      timer.fn();
      await Promise.resolve();
    }
  }
  const live = new Map(scenes.map((key) => [key, { revision: 1, snapshot: original(key) }]));
  const drafts = new Map();
  const backend = {
    rejectSave: false,
    async live(key) {
      return live.get(key);
    },
    async state(key) {
      return { draft: drafts.get(key) ?? null, head: live.get(key).revision };
    },
    async history() {
      return [];
    },
    async saveDraft(key, snapshot, expectedDraft, expectedHead) {
      if (expectedHead !== undefined && live.get(key).revision !== expectedHead)
        throw new Error("Live revision changed.");
      if (backend.rejectSave) throw new Error("offline");
      assert.equal(drafts.get(key)?.version ?? 0, expectedDraft);
      const version = expectedDraft + 1;
      drafts.set(key, { version, snapshot });
      return { version };
    },
    async publish(key, version, head) {
      if (live.get(key).revision !== head) throw new Error("Live revision changed.");
      assert.equal(drafts.get(key).version, version);
      live.set(key, { revision: head + 1, snapshot: drafts.get(key).snapshot });
      return head + 1;
    },
  };
  async function session(key = scenes[0]) {
    const draft = new DraftSession(key, backend, () => {}, clock);
    await draft.load();
    return draft;
  }
  return { advance, live, drafts, backend, session };
}

test("edit → syncing → differs after 600 ms; equal to live → live", async () => {
  const { session, advance, drafts } = harness();
  const draft = await session();
  draft.commit(edit(draft.key, 1));
  await advance(500);
  draft.commit(edit(draft.key, 2));
  await advance(599);
  assert.equal(draft.status, "syncing");
  assert.equal(drafts.size, 0);
  await advance(1);
  assert.equal(draft.status, "differs");
  assert.equal(drafts.get(draft.key).snapshot.spawn.x, 2);
  draft.commit(original(draft.key));
  await advance(600);
  assert.equal(draft.status, "live");
});

test("save failure → error; retry → syncing", async () => {
  const { session, advance, backend } = harness();
  const draft = await session();
  backend.rejectSave = true;
  draft.commit(edit(draft.key, 1));
  await advance(600);
  assert.equal(draft.status, "error");
  backend.rejectSave = false;
  draft.retry();
  assert.equal(draft.status, "syncing");
  await advance(600);
  assert.equal(draft.status, "differs");
});

test("publish with a stale head surfaces the stale alert and keeps the draft", async () => {
  const { session, advance, live } = harness();
  const draft = await session();
  draft.commit(edit(draft.key, 1));
  await advance(600);
  live.set(draft.key, { revision: 2, snapshot: edit(draft.key, 4) });
  draft.setConfirm({ kind: "publish" });
  await draft.confirmChange();
  assert.equal(draft.stale, 2);
  assert.equal(draft.snapshot.spawn.x, 1);
  await draft.load(true);
  await advance(600);
  assert.equal(draft.stale, null);
  assert.equal(draft.snapshot.spawn.x, 4);
  assert.equal(draft.status, "live");
});

test("undo/redo per key, 100-step cap, any new edit clears redo", async () => {
  const { session } = harness();
  const first = await session();
  const second = await session(scenes[1]);
  for (let x = 1; x <= 101; x++) first.commit(edit(first.key, x / 2));
  assert.equal(second.canUndo, false);
  for (let i = 0; i < 100; i++) first.undo();
  assert.equal(first.canUndo, false);
  assert.equal(first.snapshot.spawn.x, 0.5);
  first.redo();
  assert.equal(first.snapshot.spawn.x, 1);
  first.commit(edit(first.key, 4));
  assert.equal(first.canRedo, false);
});

test("a drag uses one undo step and publishes the saved snapshot", async () => {
  const { session, advance } = harness();
  const draft = await session();
  draft.change(edit(draft.key, 1));
  draft.change(edit(draft.key, 2));
  draft.commit();
  draft.undo();
  assert.equal(draft.snapshot.spawn.x, 0);
  assert.equal(draft.canUndo, false);
  draft.redo();
  await advance(600);
  draft.setConfirm({ kind: "publish" });
  await draft.confirmChange();
  assert.equal(draft.revision, 2);
  assert.equal(draft.status, "live");
});

test("restore autosaves only the draft, retains earlier undo and supports redo", async () => {
  const { session, advance, live, drafts } = harness();
  const draft = await session();
  draft.commit(edit(draft.key, 2));
  await advance(600);
  const old = original(draft.key);
  assert.equal(await draft.restore(1, old), true);
  await advance(600);
  assert.deepEqual(drafts.get(draft.key).snapshot, old);
  assert.deepEqual(live.get(draft.key), { revision: 1, snapshot: old });
  draft.undo();
  assert.equal(draft.snapshot.spawn.x, 2);
  assert.equal(draft.canUndo, true);
  draft.redo();
  assert.deepEqual(draft.snapshot, old);
  draft.undo();
  draft.undo();
  assert.deepEqual(draft.snapshot, old);
  assert.equal(draft.canUndo, false);
});

test("restore rejects stale, busy, unsaved, future or unrelated snapshots", async () => {
  const { session, advance } = harness();
  const draft = await session();
  const next = edit(draft.key, 5);
  assert.equal(await draft.restore(2, next), false);
  assert.equal(await draft.restore(1, edit(scenes[1], 1)), false);
  draft.stale = 2;
  assert.equal(await draft.restore(1, next), false);
  draft.stale = null;
  draft.busy = true;
  assert.equal(await draft.restore(1, next), false);
  draft.busy = false;
  draft.commit(edit(draft.key, 3));
  assert.equal(await draft.restore(1, next), false);
  await advance(600);
  draft.setConfirm({ kind: "publish" });
  const pending = draft.confirmChange();
  assert.equal(await draft.restore(1, next), false);
  await pending;
  assert.equal(draft.snapshot.spawn.x, 3);
});

test("undo and redo order spans scene and shared restores while other scenes stay independent", async () => {
  const { live, session, advance } = harness();
  const shared = { far: { scale: 0.8 }, near: { scale: 1 } };
  live.set("perspective", { revision: 2, snapshot: shared });
  const local = await session(),
    other = await session(scenes[1]),
    global = await session("perspective");
  local.commit(edit(local.key, 7));
  await advance(600);
  assert.equal(await global.restore(1, { ...shared, near: { scale: 1.1 } }), true);
  other.commit(edit(other.key, 11));
  const target = (dir) => historyTarget(local, global, dir);
  assert.equal(target("undo"), global);
  target("undo").undo();
  assert.equal(global.snapshot, shared);
  assert.equal(target("undo"), local);
  target("undo").undo();
  assert.equal(target("redo"), local);
  target("redo").redo();
  assert.equal(target("redo"), global);
  target("redo").redo();
  assert.equal(global.snapshot.near.scale, 1.1);
  assert.equal(live.get("perspective").revision, 2);
  assert.equal(other.snapshot.spawn.x, 11);
});

test("a changed head rejects restore without mutating the draft or losing redo", async () => {
  const { session, advance, live, drafts } = harness();
  const draft = await session();
  draft.commit(edit(draft.key, 12));
  draft.undo();
  await advance(600);
  live.set(draft.key, { revision: 2, snapshot: edit(draft.key, 21) });
  const restoring = draft.restore(1, edit(draft.key, 8));
  assert.equal(draft.busy, true);
  assert.equal(await draft.restore(1, edit(draft.key, 9)), false);
  assert.equal(await restoring, false);
  assert.equal(draft.stale, 2);
  assert.equal(draft.snapshot.spawn.x, 0);
  assert.equal(draft.canRedo, true);
  assert.equal(drafts.size, 0);
});
