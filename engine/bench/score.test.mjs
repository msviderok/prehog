import assert from "node:assert/strict";
import { test } from "node:test";
import { added, agreement, components, forbidden, missing } from "./score.mjs";

test("only what is new counts", () => {
  const before = components("<Button /><Notice>");
  const after = components("<Button /><Button><Empty /></Button><div />");
  assert.deepEqual(added(before, after), { Button: 1, Empty: 1 });
});
test("agreement goes from none to all", () => {
  assert.equal(agreement({ A: 1 }, { A: 1 }), 1);
  assert.equal(agreement({ A: 1 }, { B: 1 }), 0);
  assert.equal(agreement({ A: 1, B: 1 }, { A: 1 }), 0.5);
  assert.equal(agreement({}, {}), 1);
});
test("alternatives are equally right, and what was there does not count", () => {
  const task = { uses: [["Button", "Action"], ["Empty"]], props: ['size="icon"|size="small"'] };
  assert.deepEqual(missing(task, "", '<Action size="small" /><Empty />'), []);
  assert.deepEqual(missing(task, "<Empty />", "<Empty /><Button />"), [
    "Empty",
    'size="icon"|size="small"',
  ]);
});
test("the system itself is not part of a task", () => {
  assert.ok(forbidden("engine/src/components/ui/Text.tsx"));
  assert.ok(forbidden("engine/src/styles/ui.css"));
  assert.ok(forbidden("engine/verify-design-system.mjs"));
  assert.ok(!forbidden("engine/src/scenery.tsx"));
});
