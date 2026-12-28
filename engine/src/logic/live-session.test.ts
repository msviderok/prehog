import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import type { LayoutBackend } from "../../../engine-bridge/layout";
import type { AssetElement, Layout } from "../../../engine-bridge/layout-types";
import { applyEdit } from "./layout-edit";
import { createHistory, takeStep, type Direction } from "./history";
import { LiveSession } from "./live-session";

const asset = (id: string, x = 10) =>
  ({
    kind: "asset",
    id,
    routeId: "main",
    asset: "sign.png",
    x,
    y: 20,
    scale: 1,
    plane: "backdrop",
  }) as AssetElement;
const layout = (...elements: AssetElement[]): Layout => ({
  scene: "main",
  floor: { left: 1, right: 99, top: 80, bottom: 99 },
  spawn: { x: 2, y: 90 },
  elements,
});
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}
async function setup(live = layout(asset("a"), asset("b"), asset("c"))) {
  const store = storage();
  const history = createHistory(store);
  const save = vi.fn(async () => 1);
  const backend = { live: async () => live, save } as unknown as LayoutBackend;
  const session = new LiveSession("main", backend, () => {}, history.record);
  await session.ready;
  const go = (direction: Direction, from = history) => {
    const step = from.next(direction)!;
    if ("kind" in step) return false;
    const next = takeStep(session.snapshot!, step, direction);
    from.pass(direction, !!next);
    if (next) session.replace(next);
    return !!next;
  };
  return { session, history, save, go, store, live };
}
const x = (session: LiveSession, id: string) =>
  (session.snapshot as Layout).elements.find((item) => item.id === id)?.x;
const order = (session: LiveSession) =>
  (session.snapshot as Layout).elements.map(({ id }) => id).join("");

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("goes live half a second after the last change, once", async () => {
  const { session, save } = await setup();
  for (const delta of [1, 2, 3])
    session.change(
      applyEdit(session.snapshot!, { type: "move", id: "a", delta: { x: delta, y: 0 } }),
    );
  await vi.advanceTimersByTimeAsync(400);
  expect(save).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  expect(save).toHaveBeenCalledExactlyOnceWith("main", session.snapshot);
  expect(session.unsaved).toBe(false);
});

test("a failed save says so and tries again", async () => {
  const { session, save } = await setup();
  save.mockRejectedValueOnce(new Error("offline"));
  session.commit(layout(asset("a", 50)));
  await vi.advanceTimersByTimeAsync(600);
  expect(session).toMatchObject({ error: "offline", unsaved: true });
  await vi.advanceTimersByTimeAsync(5000);
  expect(session).toMatchObject({ error: null, unsaved: false });
});

test("undo and redo bring back order, removed elements and the floor, also after a reload", async () => {
  const { session, history, go, store, live } = await setup();
  session.commit(applyEdit(session.snapshot!, { type: "remove", id: "b" }));
  session.commit(applyEdit(session.snapshot!, { type: "order", id: "a", target: "c" }));
  session.commit(applyEdit(session.snapshot!, { type: "edge", edge: "left", value: 7 }));
  const last = session.snapshot;
  expect(order(session)).toBe("ca");
  for (const _ of [1, 2, 3]) expect(go("undo")).toBe(true);
  expect(session.snapshot).toEqual(live);
  expect(history.next("undo")).toBeUndefined();
  const reloaded = createHistory(store);
  for (const _ of [1, 2, 3]) expect(go("redo", reloaded)).toBe(true);
  expect(session.snapshot).toEqual(last);
});

test("a new change ends the redos", async () => {
  const { session, history, go } = await setup();
  session.commit(applyEdit(session.snapshot!, { type: "move", id: "a", delta: { x: 5, y: 0 } }));
  go("undo");
  expect(history.next("redo")).toBeDefined();
  session.commit(applyEdit(session.snapshot!, { type: "move", id: "b", delta: { x: 5, y: 0 } }));
  expect(history.next("redo")).toBeUndefined();
});

test("a step about something that is different by now is passed over", async () => {
  const { session, history, go } = await setup();
  session.commit(applyEdit(session.snapshot!, { type: "move", id: "a", delta: { x: 5, y: 0 } }));
  session.commit(applyEdit(session.snapshot!, { type: "move", id: "b", delta: { x: 5, y: 0 } }));
  // Somebody else moved b.
  session.replace(applyEdit(session.snapshot!, { type: "move", id: "b", delta: { x: 9, y: 0 } }));
  expect(go("undo")).toBe(false);
  expect(go("undo")).toBe(true);
  expect([x(session, "a"), x(session, "b")]).toEqual([10, 24]);
  expect(history.next("undo")).toBeUndefined();
});
