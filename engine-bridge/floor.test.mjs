import { currentHall, onHall } from "./hall.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { connectFloor } from "./floor.ts";
import { original } from "./index.ts";

test("hall registration is scoped, latest wins, and failures retain the prior texture", async (t) => {
  const events = [];
  const origin = "http://localhost:3000";
  const pending = [];
  globalThis.location = new URL(origin);
  globalThis.window = new EventTarget();
  globalThis.Image = class {
    getAttribute() {
      return this.src;
    }
    decode() {
      return new Promise((resolve, reject) => pending.push({ resolve, reject }));
    }
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.location;
    delete globalThis.Image;
  });

  const styles = new Map();
  const floor = {
    style: {
      setProperty: (key, value) => styles.set(key, value),
      removeProperty: (key) => styles.delete(key),
    },
    toggleAttribute() {},
  };
  const off = onHall((api) => events.push(api));
  assert.equal(currentHall(), null);
  const stop = connectFloor(new EventTarget(), floor, [
    { name: original.name, src: "/wood.png" },
    { name: "tile", src: "/tile.png" },
  ]);
  assert.equal(events.at(-1), currentHall());
  function apply(material) {
    return currentHall().apply({ ...original, ...material });
  }
  for (const invalid of [
    { tile: 513 },
    { opacity: -1 },
    { opacity: 101 },
    { hue: -1 },
    { hue: 361 },
    { tile: 32.5 },
  ])
    assert.equal(await apply(invalid), false);
  apply({ name: "unregistered" });
  apply({ tile: -1 });
  apply({ name: "local:../../butler.db" });
  apply({ name: "local:123-456:bad" });
  apply({ name: "tile:https://example.org/tile.png" });
  apply({ name: "tile:123-456:" + "a".repeat(64) + ":1:0:16" });
  apply({ name: "tile:123-456:" + "a".repeat(64) + ":0:0:8" });
  assert.equal(pending.length, 0);
  apply({});
  apply({ name: "tile" });
  pending[1].resolve();
  await Promise.resolve();
  pending[0].resolve();
  await Promise.resolve();
  assert.equal(styles.get("--pp-img-wood"), 'url("/tile.png")');
  const failed = apply({});
  pending[2].reject();
  await new Promise(setImmediate);
  assert.equal(await failed, false);
  assert.equal(styles.get("--pp-img-wood"), 'url("/tile.png")');
  const hash = "a".repeat(64);
  apply({ name: "local:123-456:" + hash });
  pending[3].resolve();
  await Promise.resolve();
  assert.equal(styles.get("--pp-img-wood"), 'url("/engine/library/image/' + hash + '")');
  const tile = "123-456:" + hash + ":64:32:16";
  apply({ name: "tile:" + tile });
  pending[4].resolve();
  await Promise.resolve();
  assert.equal(styles.get("--pp-img-wood"), 'url("/engine/library/tile/' + tile + '")');
  apply({});
  currentHall().clear();
  stop();
  off();
  pending[5].resolve();
  await Promise.resolve();
  assert.equal(styles.has("--pp-img-wood"), false);
  assert.equal(events.at(-1), null);
});
