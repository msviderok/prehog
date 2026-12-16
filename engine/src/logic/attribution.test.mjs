import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./attribution.ts";
import { licenseLink } from "../../../engine-bridge/publishing.ts";
test("CC0 attribution is None", () => assert.deepEqual(m.attributionFor("CC0", "a", "b"), "None"));
test("CC BY attribution names image creator and license", () =>
  assert.deepEqual(
    m.attributionFor("CC BY 4.0", "Brick_01-128x128.png", "Screaming Brain Studios"),
    '"Brick_01-128x128" by Screaming Brain Studios, CC BY 4.0',
  ));
test("every pickable license has a licenseLink", () =>
  assert.deepEqual(
    m.pickableLicenses.every((x) => !!licenseLink(x)),
    true,
  ));
