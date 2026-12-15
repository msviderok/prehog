import assert from "node:assert/strict";
import test from "node:test";
import { createFloorLayer, publishedSurface } from "./live-floor.ts";
import { original } from "./index.ts";

const textures = [{ name: original.name, src: "/wood.png" }];
const { name, ...settings } = original;
const view = (name) => ({ asset: { kind: "bundled", name }, settings });

function fixture() {
  const styles = new Map();
  const tasks = new Map();
  const layer = createFloorLayer({
    style: {
      setProperty: (key, value) => styles.set(key, value),
      removeProperty: (key) => styles.delete(key),
    },
  }, (src) => new Promise((resolve, reject) => tasks.set(src, { resolve, reject })));
  return { layer, styles, tasks, image: () => styles.get("--pp-img-wood") };
}

test("player updates without an editor, decodes before swap and falls back on error", async () => {
  const { layer, styles, tasks, image } = fixture();
  assert.equal(publishedSurface(view("missing"), textures), null);
  assert.equal(publishedSurface({ asset: { kind: "upload", url: "https://example.org/f/1" }, settings }, textures), null);
  const first = layer.setLive(publishedSurface(view(original.name), textures));
  assert.equal(image(), undefined);
  tasks.get("/wood.png").resolve();
  await first;
  assert.equal(image(), 'url("/wood.png")');
  const url = "https://fixture.ufs.sh/f/valid-image";
  const replacement = layer.setLive(publishedSurface({ asset: { kind: "upload", url }, settings }, textures));
  assert.equal(image(), 'url("/wood.png")');
  tasks.get(url).reject(new Error("Offline"));
  await replacement;
  assert.equal(image(), undefined);
  assert.equal(styles.size, 0);
});

test("rapid live updates, rollback and local edits honor precedence and detach", async () => {
  const { layer, tasks, image, styles } = fixture();
  const first = layer.setLive({ src: "/old.png", settings });
  const active = layer.setLive({ src: "/new.png", settings });
  tasks.get("/new.png").resolve();
  await active;
  tasks.get("/old.png").resolve();
  await first;
  assert.equal(image(), 'url("/new.png")');

  const local = layer.setLocal("/preview.png", { ...original, tile: 64 });
  tasks.get("/preview.png").resolve();
  await local;
  assert.equal(styles.get("--floor-tile"), "64px");
  const rollback = layer.setLive({ src: "/old.png", settings });
  tasks.get("/old.png").resolve();
  await rollback;
  assert.equal(image(), 'url("/preview.png")');
  const lateLocal = layer.setLocal("/late.png", original);
  layer.clearLocal();
  tasks.get("/late.png").resolve();
  await lateLocal;
  assert.equal(image(), 'url("/old.png")');

  const lateLive = layer.setLive({ src: "/last.png", settings });
  layer.dispose();
  tasks.get("/last.png").resolve();
  await lateLive;
  assert.equal(image(), undefined);
});
