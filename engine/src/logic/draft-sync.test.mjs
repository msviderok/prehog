import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./draft-sync.ts";
import { original as a } from "../../../engine-bridge/index.ts";
const b = { ...a, hue: 1 },
  s = m.initialSync(a, a),
  w = m.keep(s, b),
  r = m.startSync(w);
test("keep moves to waiting and records the kept material", () =>
  assert.deepEqual([w.phase, w.kept], ["waiting", b]));
test("syncDone returns to idle when nothing changed meanwhile", () =>
  assert.deepEqual(m.syncDone(r, b).phase, "idle"));
test("syncDone stays waiting when a newer keep arrived during sync", () =>
  assert.deepEqual(m.syncDone(m.keep(r, a), b).phase, "waiting"));
test("syncFailed keeps the message and draftStatus is error", () =>
  assert.deepEqual(
    [m.syncFailed(r, "oops").error, m.draftStatus(m.syncFailed(r, "oops"), a)],
    ["oops", "error"],
  ));
test("draftStatus is live when kept equals live and nothing is pending", () =>
  assert.deepEqual(m.draftStatus(s, a), "live"));
test("draftStatus is differs when synced kept differs from live", () =>
  assert.deepEqual([m.draftStatus(s, b), m.draftStatus(s, null)], ["differs", "differs"]));
test("invalid JSON → {}", () => assert.deepEqual(m.readRevisionMap("bad"), {}));
test("cap drops the lowest", () =>
  assert.deepEqual(
    Object.keys(
      Array.from({ length: 51 }, (_, i) => i + 1).reduce(
        (map, i) => m.recordRevision(map, i, { material: a }),
        {},
      ),
    ),
    Array.from({ length: 50 }, (_, i) => String(i + 2)),
  ));
