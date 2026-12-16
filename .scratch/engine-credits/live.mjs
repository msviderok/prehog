import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const fixture =
  process.env.PREHOG_ENGINE_CHECKDIR ?? readFileSync("/tmp/prehog-engine-checkdir", "utf8").trim();
const { chromium } = createRequire(join(fixture, "package.json"))("playwright-core");
const refs = readFileSync(join(fixture, "refs.json"), "utf8");

const origin = "http://localhost:3000";
const toggleModule = "/src/components/game-ui/EngineToggle.tsx";
const source = await (await fetch(origin + toggleModule)).text();
const sessionPath = source.match(/"([^"]*engine-bridge\/session.ts[^"]*)"/)?.[1];
assert.ok(sessionPath, "Port 3000 must serve the shared Prehog checkout");
const browser = await chromium.launch({ channel: "chrome" });

async function installHall(page) {
  // The synthetic document lacks Chrome's network metadata for Vite's LAN check.
  // Serve the HMR handshake locally; the game and sidebar modules still use port 3000.
  await page.routeWebSocket(/^ws:\/\/localhost:3000\/\?token=/, (socket) => {
    socket.send(JSON.stringify({ type: "connected" }));
  });
  await page.route(origin + "/personal*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{margin:0;--ph-mustard-yellow:yellow}</style>
      <div id="test"></div><div data-game-frame class="contents"><main class="w-screen h-screen">
      <div class="pp-root"><div tabindex="0" class="pp-viewport"><div class="pp-world"></div></div></div>
      </main></div><script type="module">
      import '/src/styles/index.css'
      import {EngineToggle} from '${toggleModule}'
      import {render} from '/@id/solid-js/web'
      import {createHallEngine} from '/src/routes/_authed/personal/-hall/engine.ts'
      import '/src/routes/_authed/personal/-hall/personal.css'
      import {assets} from '/src/routeAssets.gen.ts'
      import {registerHall} from '${sessionPath}'
      const refs = Object.fromEntries(Object.entries(${refs}).map(([key, tag]) => [key, document.createElement(tag)]))
      Object.assign(refs, {root:document.querySelector('.pp-root'),vp:document.querySelector('.pp-viewport'),world:document.querySelector('.pp-world')})
      window.hall = createHallEngine(refs, {onExit(){}})
      window.gameNode = refs.world
      const textures = Object.values(assets['/_authed/tour/']).filter(asset => /^(Wood|Brick|Dirt|Plaster|Stone|Tile)_.*(128x128|256x256).png$/.test(asset.name))
      window.unregisterHall = registerHall(refs.vp, document.querySelector('.pp-floor'), textures)
      render(EngineToggle, document.getElementById('test'))
      </script>`,
    }),
  );
}

const headers = { "X-Prehog-Editor": "1" };
const viewport = { width: 1440, height: 940 };
const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

const dock = page.frameLocator(".engine-sidebar");
const panel = dock.getByRole("complementary", { name: "Floor inspector" });
const detail = dock.locator(".asset-detail");
const grip = page.getByRole("separator", { name: "Resize library" });
const button = (name) => dock.getByRole("button", { name, exact: true });
const search = () => panel.getByRole("textbox", { name: "Search materials or tags" });
const sheet = detail.locator(".asset-detail-sheet");
const caption = detail.locator(".asset-detail-caption");
const use = () => detail.getByRole("button", { name: "Use tile", exact: true });
const floorStyle = () =>
  page.locator(".pp-floor").evaluate((node) => node.style.getPropertyValue("--pp-img-wood"));
const selected = (id) =>
  page.waitForFunction(
    (id) =>
      document.querySelector(".pp-floor").style.getPropertyValue("--pp-img-wood").includes(id),
    id,
  );
const catalog = await fetch(origin + "/engine/library/catalog", { headers }).then((r) => r.json());
const tiny = catalog.find((p) => p.title === "Tiny Texture Pack 2");
const brick = tiny.images.find((i) => i.file.endsWith("/Brick_01-128x128.png"));
const prototype = catalog.find((p) => p.title === "Prototype Textures");
const rect = prototype.images.find((i) => i.file === "Preview.png");
const many = catalog.find((p) => p.title.includes("PVFX Foundry"));
assert.ok(brick && rect && many);
assert.ok(catalog.every((p) => !("notices" in p || "account" in p || "licenseEvidence" in p)));

async function openEditor() {
  await page.getByRole("button", { name: "Engine", exact: true }).click();
  await button("Asset library").click();
  await panel.waitFor();
  await page.waitForFunction(
    () =>
      Number(
        document.querySelector(".engine-sidebar").contentDocument.querySelector(".filters span")
          ?.textContent,
      ) > 157,
  );
}
async function pick(file) {
  await search().fill(file);
  const result = panel.locator(".swatches button").first();
  await result.click();
  await result.getAttribute("aria-pressed").then((value) => assert.equal(value, "true"));
  if (!(await button("Tiles & credits").isVisible())) await button("Details").click();
  await button("Tiles & credits").click();
  await detail.waitFor();
}
async function closeDetail() {
  await button("Back").click();
  await detail.waitFor({ state: "detached" });
}
async function widthTo(width) {
  if (width === 420) await grip.press("Enter");
  else {
    const box = await grip.boundingBox();
    const current = await page.locator(".engine-sidebar").evaluate((node) => node.clientWidth);
    const x = box.x + box.width / 2;
    await page.mouse.move(x, 400);
    await page.mouse.down();
    await page.mouse.move(x + (current - width), 400, { steps: 5 });
    await page.mouse.up();
  }
  await page.waitForFunction(
    (width) => document.querySelector(".engine-sidebar")?.clientWidth === width,
    width,
  );
}
function geometry(node, mock) {
  const q = (selector) => node.querySelector(selector);
  const size = (el) => {
    const { width, height } = el.getBoundingClientRect();
    return [Math.round(width * 10) / 10, Math.round(height * 10) / 10];
  };
  const tabs = [...q(mock ? "#navtabs" : ".asset-detail-tabs").children].map(size);
  const scroll = q(mock ? "#scroll" : ".asset-detail-scroll");
  const controls = [
    ...q(mock ? "#tiles .row" : ".asset-detail-scroll .asset-detail-row").querySelectorAll(
      "button",
    ),
  ].map(size);
  const input = q(mock ? "#author" : 'input[placeholder="Enter credit text or None"]');
  const sheet = q(mock ? "#sheet" : ".asset-detail-sheet");
  const crop = q(mock ? "#crop" : ".asset-detail-crop");
  const apply = q(mock ? "#apply" : ".asset-detail-scroll [data-detail-action]");
  return {
    panel: size(node),
    tabs,
    controls,
    sheet: size(sheet),
    crop: size(crop),
    apply: size(apply),
    input: size(input),
    footer: size(q("footer")),
    scroll: size(scroll),
    overflow: scroll.scrollWidth - scroll.clientWidth,
  };
}

try {
  console.log("Google Chrome", browser.version());
  await installHall(page);
  await page.goto(origin + "/personal?credits-parity=1#hall");
  await openEditor();
  await pick("Brick_01-128x128.png");
  await sheet.waitFor();
  await detail.getByText("Publishing blocked", { exact: true }).waitFor();
  await detail.locator(".asset-detail-flag").getByText("Needs review").waitFor();

  for (const width of [320, 420, 560]) {
    await widthTo(width);
    const mock = await context.newPage();
    try {
      await mock.goto(new URL("./mockup.html?width=" + width, import.meta.url).href);
      await mock.waitForFunction(() => document.querySelector("#sheet").width === 512);
      for (const tab of ["Tiles", "Credits"]) {
        await button(tab).click();
        await mock.getByRole("button", { name: tab, exact: true }).click();
        const baseline = await mock.locator("aside").evaluate(geometry, true);
        const live = await detail.evaluate(geometry, false);
        console.log(JSON.stringify({ width, tab, mockup: baseline, live }));
        assert.equal(baseline.panel[0], width);
        assert.equal(live.panel[0], width);
        assert.deepEqual(live.tabs, baseline.tabs);
        assert.deepEqual(live.sheet, baseline.sheet);
        assert.deepEqual(live.crop, baseline.crop);
        assert.deepEqual(live.input, baseline.input);
        assert.equal(live.footer[1], baseline.footer[1]);
        assert.deepEqual(live.controls, baseline.controls);
        assert.deepEqual(live.apply, baseline.apply);
        assert.equal(live.overflow, 0);
        assert.ok(live.controls.every(([, height]) => height === (tab === "Tiles" ? 28 : 0)));
        if (tab === "Tiles") assert.equal(live.apply[1], 28);
      }
    } finally {
      await mock.close();
    }
  }

  await button("Tiles").click();
  await button("16 px").click();
  await sheet.click({ position: { x: 2, y: 2 } });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  assert.match(await caption.textContent(), /Column 2 · Row 2/);
  await selected(brick.sha256);
  const brickTile = tiny.id + ":" + brick.sha256 + ":16:16:16";
  const tileUrl = origin + "/engine/library/tile/" + brickTile;
  assert.equal(
    (await fetch(origin + "/engine/library/tile/123-456:" + "a".repeat(64) + ":0:0:16")).status,
    404,
  );
  await use().click();
  await selected(brickTile);
  assert.match(await floorStyle(), /\/engine\/library\/tile\//);
  const pixelsMatch = await detail.locator(".asset-detail-crop").evaluate(async (canvas, url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const clone = document.createElement("canvas");
    clone.width = image.naturalWidth;
    clone.height = image.naturalHeight;
    const expected = canvas.getContext("2d").getImageData(0, 0, 16, 16).data;
    const out = clone.getContext("2d");
    out.drawImage(image, 0, 0);
    const actual = out.getImageData(0, 0, 16, 16).data;
    return (
      clone.width === 16 && clone.height === 16 && expected.every((value, i) => value === actual[i])
    );
  }, tileUrl);
  assert.equal(pixelsMatch, true);
  await button("Undo").click();
  await page.waitForFunction(
    (hash) =>
      document
        .querySelector(".pp-floor")
        .style.getPropertyValue("--pp-img-wood")
        .includes("/image/" + hash),
    brick.sha256,
  );
  await use().click();
  await selected(brickTile);

  await button("Credits").click();
  await detail.locator("summary").click();
  await detail.getByText("License.txt", { exact: true }).waitFor();
  const creator = detail.getByRole("textbox", { name: "Creator", exact: true });
  const license = detail.getByRole("textbox", { name: "License", exact: true });
  const attribution = detail.getByRole("textbox", { name: "Required attribution" });
  const scope = detail.getByRole("combobox", { name: "Apply to" });
  const confirm = () => button("Confirm rights & credits");
  assert.equal(await license.inputValue(), "");
  assert.equal(await confirm().isEnabled(), false);
  await creator.fill("Isolated fixture creator");
  await license.fill("CC0");
  assert.equal(await confirm().isEnabled(), false);
  await attribution.fill("Isolated fixture credit");
  await confirm().click();
  await detail.getByText("Credits confirmed", { exact: true }).waitFor();
  assert.match(
    await detail.locator(".asset-detail-credit").textContent(),
    /Isolated fixture credit · Crop 16 × 16 at 16, 16/,
  );
  await scope.selectOption("image");
  await creator.fill("Image override fixture");
  await confirm().click();
  await detail
    .locator(".asset-detail-credit")
    .getByText(/Image override fixture/)
    .waitFor();
  await closeDetail();
  assert.equal(await search().inputValue(), "Brick_01-128x128.png");
  const derived = panel.locator(".swatches button:has(img[src*='/tile/'])");
  await derived.waitFor();
  await search().fill("Brick_02-128x128.png");
  const hovered = panel.locator(".swatches button").first();
  await hovered.hover();
  assert.equal(await button("Tiles & credits").isVisible(), true);
  await button("Tiles & credits").click();
  await button("Credits").click();
  await detail
    .locator(".asset-detail-credit")
    .getByText(/Image override fixture/)
    .waitFor();
  await page.reload();
  if (!(await grip.isVisible()))
    await page.getByRole("button", { name: "Engine", exact: true }).click();
  await button("Asset library").click();
  await pick("Brick_01-128x128.png");
  await button("Credits").click();
  await detail.getByText("Credits confirmed", { exact: true }).waitFor();
  await page.waitForFunction(
    () =>
      document
        .querySelector(".engine-sidebar")
        .contentDocument.querySelector('input[aria-label="Creator"]').value ===
      "Image override fixture",
  );
  await button("Use pack defaults").click();
  await page.waitForFunction(
    () =>
      document
        .querySelector(".engine-sidebar")
        .contentDocument.querySelector('input[aria-label="Creator"]').value ===
      "Isolated fixture creator",
  );
  assert.match(
    await detail.locator(".asset-detail-credit").textContent(),
    /Isolated fixture credit/,
  );
  await closeDetail();
  const blend = panel.locator(".swatches button:has(img[src*='/tile/'])");
  await blend.hover();
  await selected(brickTile);
  await page.keyboard.down("c");
  await page.waitForFunction(
    (hash) =>
      document
        .querySelector(".pp-floor")
        .style.getPropertyValue("--pp-img-wood")
        .includes("/image/" + hash),
    brick.sha256,
  );
  await page.keyboard.up("c");
  await selected(brickTile);
  await search().hover();
  await page.waitForFunction(
    (hash) =>
      document
        .querySelector(".pp-floor")
        .style.getPropertyValue("--pp-img-wood")
        .includes("/image/" + hash),
    brick.sha256,
  );
  await button("Reset").click();
  await selected("Wood_13-256x256.png");

  // Change evidence only for this context. The stored confirmation must fail closed.
  const evidenceUrl = origin + "/engine/library/evidence?pack=" + tiny.id;
  await page.route(evidenceUrl, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), revision: "f".repeat(64) },
    });
  });
  await pick("Brick_01-128x128.png");
  await button("Credits").click();
  await detail.getByText("Publishing blocked", { exact: true }).waitFor();
  await detail.getByText("Needs review", { exact: true }).waitFor();
  assert.equal(await license.inputValue(), "");
  await closeDetail();
  await page.unroute(evidenceUrl);

  await panel
    .getByRole("combobox", { name: "Filter materials" })
    .selectOption("pack:" + prototype.id);
  await pick("Preview.png");
  await sheet.waitFor();
  const rectRatio = await sheet.evaluate((node) => node.clientWidth / node.clientHeight);
  assert.ok(Math.abs(rectRatio - rect.width / rect.height) < 0.02);
  await button("64 px").click();
  const bounds = await sheet.boundingBox();
  await page.mouse.click(bounds.x + bounds.width - 2, bounds.y + bounds.height - 1);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  assert.match(await caption.textContent(), /Column 14 · Row 8/);
  await use().click();
  await selected(prototype.id + ":" + rect.sha256 + ":832:448:64");
  await closeDetail();
  const register = (id) =>
    fetch(origin + "/engine/library/register-tile?id=" + encodeURIComponent(id), {
      method: "POST",
      headers,
    });
  for (const id of [
    brickTile + "../",
    brickTile.replace(":16:16:", ":160:16:"),
    brickTile.replace(":16:16:", ":1:16:"),
  ])
    assert.equal((await register(id)).status, 422);

  // Reject the detail's decode even when Chrome already has the original in its image cache.
  await dock.locator("body").evaluate((body, hash) => {
    const win = body.ownerDocument.defaultView;
    const decode = win.HTMLImageElement.prototype.decode;
    win.HTMLImageElement.prototype.decode = function () {
      if (this.src.endsWith("/image/" + hash))
        return Promise.reject(new win.DOMException("Fixture decode failure", "EncodingError"));
      return decode.call(this);
    };
  }, rect.sha256);
  await button("Tiles & credits").click();
  await detail.getByText("Image unavailable", { exact: true }).waitFor();
  assert.equal(await use().isEnabled(), false);
  assert.match(await floorStyle(), /:832:448:64/);
  await closeDetail();

  await panel.getByRole("combobox", { name: "Filter materials" }).selectOption("pack:" + many.id);
  const small = many.images.find((i) => Math.min(i.width, i.height) < 16);
  assert.ok(small);
  await pick(small.file);
  await detail.getByText("No complete tiles", { exact: true }).waitFor();
  assert.equal(await use().isEnabled(), false);
  assert.equal(await button("16 px").isEnabled(), false);
  await button("Credits").click();
  await detail.getByText(/Check multiple notices/).waitFor();
  await detail.getByText("Publishing blocked", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Real floor pixels, history, compare, restore, evidence, isolated reviews, reload, rectangular bounds and failure states passed. Zero console errors.",
  );
} catch (error) {
  if (errors.length) console.error(errors);
  throw error;
} finally {
  await context.close();
  await browser.close();
}
