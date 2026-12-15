import assert from "node:assert/strict";
import test from "node:test";
import { connectFloor } from "./floor.ts";
import { original, isHallEvent } from "./index.ts";

test("floor messages are scoped, latest wins, and failures retain the prior texture", async (t) => {
  const events = [];
  const parent = { postMessage: (event) => events.push(event) };
  const origin = "http://localhost:3000";
  const pending = [];
  globalThis.location = new URL(origin);
  globalThis.window = Object.assign(new EventTarget(), { parent });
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
  const stop = connectFloor(
    new EventTarget(),
    floor,
    [
      { name: original.name, src: "/wood.png" },
      { name: "tile", src: "/tile.png" },
    ],
    parent,
  );
  assert.ok(isHallEvent({ source: parent, origin, data: events[0] }, parent));
  assert.ok(
    !isHallEvent({ source: parent, origin, data: { type: "prehog.hall", ready: true } }, parent),
  );
  function apply(material, source = parent, from = origin) {
    window.dispatchEvent(
      Object.assign(new Event("message"), {
        source,
        origin: from,
        data: { type: "floor.apply", material: { ...original, ...material } },
      }),
    );
  }
  apply({}, {});
  apply({}, parent, "https://example.org");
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
  apply({});
  pending[2].reject();
  await new Promise(setImmediate);
  assert.equal(events.at(-1).type, "floor.failed");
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
  stop();
  pending[5].resolve();
  await Promise.resolve();
  assert.equal(styles.has("--pp-img-wood"), false);
  assert.equal(events.at(-1).ready, false);
});
