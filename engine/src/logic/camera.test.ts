import { test, assert } from "vite-plus/test";
import { fitCamera, logicalAt, zoomAt, edgeVelocity, glideAt } from "./camera.ts";
const scene = { width: 9785, height: 1080 };
test("fit includes the entire scene even below manual zoom minimum", () => {
  const c = fitCamera(scene, { width: 800, height: 600 });
  assert.equal(c.x, 4892.5);
  assert.ok(c.zoom * scene.width <= 760.001);
});
test("zoom preserves the logical point under the cursor at both limits", () => {
  const c = { x: 421, y: 203, zoom: 0.8 },
    p = { x: 222, y: -12 };
  for (const z of [0, 50]) {
    const next = zoomAt(c, p, z);
    assert.equal(next.zoom, z === 0 ? 0.1 : 16);
    assert.deepEqual(logicalAt(next, p), logicalAt(c, p));
  }
});
test("two viewports map to the same world coordinates and logical grid", () => {
  for (const width of [640, 1800]) {
    const c = fitCamera(scene, { width, height: 700 });
    const p = logicalAt(c, { x: (2401 - c.x) * c.zoom, y: (700 - c.y) * c.zoom });
    assert.ok(Math.abs((p.x / scene.width) * 100 - (2401 / 9785) * 100) < 1e-8);
    assert.equal(Math.round(p.x / 8) * 8, 2400);
    assert.ok(Math.abs(p.y - 700) < 1e-8);
  }
});
test("edge scrolling accelerates", () => {
  assert.equal(edgeVelocity(300, 600), 0);
  assert.ok(edgeVelocity(1, 600) < edgeVelocity(22, 600));
  assert.equal(edgeVelocity(650, 600), 640);
});
test("a glide starts here, ends exactly there and never overshoots", () => {
  const from = { x: 0, y: 0, zoom: 1 },
    to = { x: 100, y: -50, zoom: 1 };
  assert.deepEqual(glideAt(from, to, 0), from);
  assert.equal(glideAt(from, to, 1), to);
  let last = 0;
  for (const t of [0.1, 0.3, 0.5, 0.8]) {
    const { x } = glideAt(from, to, t);
    assert.ok(x > last && x < 100);
    last = x;
  }
});
