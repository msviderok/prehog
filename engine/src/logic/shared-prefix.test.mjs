import assert from "node:assert/strict";
import test from "node:test";
import { sharedPrefix } from "./shared-prefix.ts";

const left = (names) => names.map((name) => name.slice(sharedPrefix(names)));

test("only what tells long names apart is left", () => {
  const pack = "JDSherbert - Footstep Foley SFX Pack - Footstep ";
  assert.deepEqual(
    left([pack + "(Lava - 1).ogg", pack + "(Lava - 2).ogg", pack + "(Leaves).ogg"]),
    ["(Lava - 1).ogg", "(Lava - 2).ogg", "(Leaves).ogg"],
  );
});
test("a bare number keeps the word before it", () => {
  assert.deepEqual(
    left(["Some Long Creator Name Gravel 1.wav", "Some Long Creator Name Gravel 2.wav"]),
    ["Gravel 1.wav", "Gravel 2.wav"],
  );
});
test("short, single and unlike names stay whole", () => {
  for (const names of [
    ["Footstep Wood 1.ogg", "Footstep Wood 2.ogg"],
    ["One very long name that is alone in its folder.wav"],
    ["A completely different long name.wav", "Nothing in common with the other.wav"],
  ])
    assert.equal(sharedPrefix(names), 0);
});
