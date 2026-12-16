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
      import {connectSession} from '/engine-bridge/session.ts'
      const refs = Object.fromEntries(Object.entries(${refs}).map(([key, tag]) => [key, document.createElement(tag)]))
      Object.assign(refs, {root:document.querySelector('.pp-root'),vp:document.querySelector('.pp-viewport'),world:document.querySelector('.pp-world')})
      window.hall = createHallEngine(refs, {onExit(){}})
      window.gameNode = refs.world
      const textures = Object.values(assets['/_authed/tour/']).filter(asset => /^(Wood|Brick|Dirt|Plaster|Stone|Tile)_.*(128x128|256x256).png$/.test(asset.name))
      window.unregisterHall = connectSession(refs.vp,document.querySelector('.pp-floor'),textures,{publishing:mock()})
      function mock(){
        let draft=null, head=2, rows=[2,1].map(revision=>({revision,date:Date.now()}))
        window.saves=0
        function add(restoredFrom){rows.unshift({revision:++head,date:Date.now(),restoredFrom});return head}
        return {state:async()=>({head,draft,uploadConfigured:true}),history:async()=>rows.slice(),
          load:async()=>({draft,floor:{settings:draft.material,asset:{kind:'bundled',name:draft.material.name}}}),
          save:async({input,expectedDraft})=>{window.saves++;return draft={...input,version:expectedDraft+1,updatedAt:Date.now()}},
          publish:async()=>add(),rollback:async({revision})=>add(revision)}
      }
      window.localOnly=()=>{window.unregisterHall();window.unregisterHall=connectSession(refs.vp,document.querySelector(".pp-floor"),textures)}
      render(EngineToggle, document.getElementById('test'))
      </script>`,
    }),
  );
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) {
      console.error(m.text().slice(0, 250));
      errors.push(m.text());
    }
  });
  page.on("response", async (r) => {
    if (r.status() >= 400) console.error(r.url(), (await r.text()).slice(0, 420));
  });
  await installHall(page);
  const pack = {
    id: "123-456",
    title: "Test tileset",
    creator: "Test Artist",
    source: "https://test.itch.io/tiles",
    images: [{ file: "Test.png", sha256: "a".repeat(64), width: 128, height: 64 }],
  };
  await page.route("**/engine/library/catalog*", (r) => r.fulfill({ json: [pack] }));
  await page.route("**/engine/library/evidence*", (r) =>
    r.fulfill({
      json: { revision: "b".repeat(64), licenseEvidence: ["CC0"], notices: [], truncated: false },
    }),
  );
  await page.route("**/engine/library/discover*", (r) => r.fulfill({ json: [] }));
  await page.route("**/engine/library/register-tile*", (r) => r.fulfill({ json: {} }));
  await page.route(/engine\/library\/(image|thumb|tile)\//, (r) =>
    r.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+O2wCmwAAAABJRU5ErkJggg==",
        "base64",
      ),
    }),
  );
  await page.goto(origin + "/personal?engine");
  const q = (s) => page.locator(s).first(),
    key = (k) => page.keyboard.press(k);
  await q(".sw").waitFor();
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const shadow = document.querySelector(".engine-host").shadowRoot;
    shadow
      .querySelector(".obj .button")
      .addEventListener("pointerenter", () => (window.entered = performance.now()), { once: true });
    new MutationObserver(() => {
      if (window.entered && !window.delay && shadow.querySelector(".tip:not([hidden])"))
        window.delay = performance.now() - window.entered;
    }).observe(shadow, { subtree: true, childList: true, attributes: true });
  });
  await q(".obj .button").hover();
  await q(".tip:visible").waitFor();
  console.log("first tooltip ms", await page.evaluate(() => window.delay));
  const nextTime = Date.now();
  await page.locator(".obj .button").nth(1).hover();
  await q(".tip:visible")
    .getByText("Redo", { exact: false })
    .or(page.locator(".tip:visible").filter({ hasText: "Redo" }))
    .first()
    .waitFor();
  console.log("next tooltip ms", Date.now() - nextTime);
  console.log(
    "units",
    await page
      .locator(".num")
      .evaluateAll((els) => els.map((e) => e.value + e.parentElement.textContent)),
  );
  for (const button of await page.locator('.button[data-size^="icon"]').all()) {
    await button.hover();
    const label = await button.getAttribute("aria-label");
    await page.locator(".tip:visible").filter({ hasText: label }).first().waitFor();
  }
  await q(".appearance .sect").click();
  await page.waitForTimeout(240);
  console.log(
    "collapsed",
    (await q(".appearance .secb").boundingBox())?.height,
    await q(".appearance").getAttribute("data-open"),
  );
  await q(".appearance .sect").click();
  await page.waitForTimeout(240);
  await page.mouse.move(400, 300);
  const rect = (s) => q(s).boundingBox();
  const mock = await browser.newPage({ viewport: { width: 2000, height: 1200 } });
  await mock.goto(new URL("./mockup.html", import.meta.url).href);
  const selectors = [".tb", ".rail.left", ".rail.right", ".sw", ".obj", ".sech"];

  for (const width of [1280, 1920, 1440]) {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 900 });
    await mock.locator('[name=w][value="' + width + '"]').evaluate((e) => e.click());
    for (const scenario of ["sheet", "license", "search", "normal"]) {
      await mock.locator('[name=scn][value="' + scenario + '"]').evaluate((e) => e.click());
      await mock.keyboard.press("`");
      await mock.keyboard.press("`");
    }
    await page.waitForTimeout(100);
    const dims = await Promise.all(
      [".tb", ".rail.left", ".rail.right", ".sw", ".obj", ".sech", "[data-game-frame]"].map(rect),
    );
    const reference = await Promise.all(
      selectors.map((s) => mock.locator(s).first().boundingBox()),
    );
    console.log(
      width,
      dims.map((d) => [d.width, d.height]),
      reference.map((d) => [d.width, d.height]),
    );
    for (const [i, axis] of ["height", "width", "width", "width", "height", "height"].entries()) {
      assert.ok(Math.abs(dims[i][axis] - reference[i][axis]) <= 1);
    }
    assert.ok(dims[3].width >= 56 && dims[3].width === dims[3].height);
    assert.equal(dims[6].x, 312);
    assert.equal(dims[6].y, 48);
    assert.equal(dims[6].width, width - 644);
    const approved = await mock.locator("#screen").screenshot();
    const actual = await page.screenshot();
    const pair = await browser.newPage({
      viewport: { width: width * 2, height: width === 1920 ? 1080 : 900 },
    });
    await pair.setContent(
      '<body style="margin:0;display:flex">' +
        [approved, actual]
          .map((buffer) => '<img src="data:image/png;base64,' + buffer.toString("base64") + '">')
          .join(""),
    );
    await pair.screenshot({ path: join(fixture, "compare-" + width + ".png") });
    await pair.close();
  }
  const sw = (n) => page.locator(".sw").nth(n);
  const floor = () => q(".pp-floor").evaluate((el) => el.style.getPropertyValue("--pp-img-wood"));
  const original = await floor();
  const requests = [];
  const watch = (r) => requests.push(r.url());
  page.on("request", watch);
  for (let i = 0; i < 5; i++) {
    const before = await floor();
    await sw(i).hover();
    await page.waitForFunction(
      (old) => document.querySelector(".pp-floor").style.getPropertyValue("--pp-img-wood") !== old,
      before,
    );
  }
  await page.mouse.move(600, 400);
  await page.waitForTimeout(120);
  assert.equal(await floor(), original);
  page.off("request", watch);
  assert.deepEqual(requests, [], "hover must not issue requests");
  assert.equal(await page.evaluate(() => localStorage.getItem("prehog.engine.draft.v1")), null);
  await sw(1).hover();
  await page.keyboard.down("c");
  await q(".cmp").waitFor();
  await page.keyboard.up("c");
  await q(".cmp").waitFor({ state: "detached" });
  await sw(1).click();
  await sw(2).click();
  await page.mouse.move(600, 400);
  assert.equal(await q(".draft").innerText(), "Syncing draft…");
  const started = Date.now();
  await page.waitForFunction(() => window.saves === 1);
  console.log("autosave ms", Date.now() - started);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => window.saves), 1);
  assert.equal(await q(".draft").innerText(), "Draft · not live");
  await key("Meta+z");
  assert.equal(await sw(1).getAttribute("aria-pressed"), "true");
  await key("Meta+Shift+z");
  assert.equal(await sw(2).getAttribute("aria-pressed"), "true");
  await q(".tb-end .button").click();
  await q(".rev").getByText("rev 3").waitFor();
  assert.equal(await q(".draft").innerText(), "Live · rev 3");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("prehog.engine.revisions.v1"))[3].material.name,
    ),
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("prehog.engine.draft.v1")).material.name,
    ),
  );
  await page.locator(".rev .button").first().click();
  await page.getByText(/from 2/).waitFor();
  const drag = async (x, to) => {
    await page.mouse.move(x, 360);
    await page.mouse.down();
    await page.mouse.move(to, 360, { steps: 5 });
    await page.mouse.up();
  };
  await drag(300, 100);
  assert.equal((await rect(".strip")).width, 12);
  await q(".strip").click();
  await key("[");
  await key("]");
  await page.reload();
  await q(".strip").waitFor();
  assert.equal(await page.locator(".strip").count(), 2);
  await key("[");
  await key("]");
  await drag(300, 480);
  await drag(1120, 960);
  await key("2");
  assert.equal(await q(".tb-dims").innerText(), "768 × 1024 · 59%");
  await key("`");
  await page.waitForTimeout(300);
  assert.equal(
    await q("[data-game-frame]").evaluate((e) => getComputedStyle(e).outlineWidth),
    "2px",
  );
  const marker = await page.evaluate(() => {
    const frame = document.querySelector("[data-game-frame]").getBoundingClientRect();
    for (const el of document.querySelectorAll("[data-hit]")) {
      const r = el.getBoundingClientRect(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      if (
        x > frame.left &&
        x < frame.right &&
        y > frame.top &&
        y < frame.bottom &&
        document.elementFromPoint(x, y)?.closest("[data-hit]") === el
      ) {
        window.hit = null;
        el.addEventListener("pointerdown", () => (window.hit = el.dataset.hit), { once: true });
        return { x, y, id: el.dataset.hit };
      }
    }
  });
  console.log("scaled marker", marker);
  assert.ok(marker);
  await page.mouse.click(marker.x, marker.y);
  assert.equal(await page.evaluate(() => window.hit), marker.id);
  await key("`");
  await key("1");
  await page.waitForTimeout(1000);
  const f = await rect(".pp-floor"),
    g = await rect(".shield");
  await page.mouse.move(g.x + g.width / 2, Math.min(g.y + g.height - 3, f.y + 5));
  assert.equal(await q(".pp-floor").getAttribute("data-inspecting"), "");
  await page.mouse.move(g.x + 5, g.y + 5);
  assert.equal(await q(".pp-floor").getAttribute("data-inspecting"), null);
  assert.equal(
    await q("[data-game-frame]").evaluate((e) => getComputedStyle(e).outlineWidth),
    "1px",
  );
  const hog = async () => (await rect(".pp-hog")).x;
  async function move() {
    const x = await hog();
    await page.keyboard.down("d");
    await page.waitForTimeout(450);
    await page.keyboard.up("d");
    return Math.abs((await hog()) - x);
  }
  assert.ok((await move()) < 1);
  await key("`");
  assert.equal(await q("[data-mode]").innerText(), "Playing");
  assert.ok((await move()) > 1);
  await key("`");
  await page.waitForTimeout(900);
  await q(".input input").fill("ddd");
  assert.ok((await move()) < 1);
  await q(".input input").fill("");
  await q(".obj .button").hover();
  await q(".tip:visible").waitFor();
  await q(".tb-end .button:last-child").click();
  await page.getByText("Engine", { exact: true }).click();
  await q(".sw").waitFor();
  assert.equal(await sw(2).getAttribute("aria-pressed"), "true");
  await q(".num").fill("128");
  await key("Enter");
  await page.waitForTimeout(80);
  console.log(
    "number",
    await q(".num").inputValue(),
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("prehog.engine.draft.v1")).material.tile,
    ),
  );
  await page.locator(".sw").last().click();
  await q(".licfix").waitFor();
  assert.equal(await page.locator(".cells button").count(), 32);
  await q(".cells button").click();
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem("prehog.engine.draft.v1")).material.name.startsWith("tile:"),
  );
  assert.equal(await q(".draft").innerText(), "Draft · needs license");
  const prev = await page.evaluate(() => window.saves);
  await q(".tb-end .button").click();
  await page.getByRole("option", { name: "CC0" }).click();
  await page.waitForFunction(() =>
    document
      .querySelector(".engine-host")
      .shadowRoot.querySelector(".draft")
      .textContent.includes("not live"),
  );
  assert.equal(await page.evaluate(() => window.saves), prev + 1);
  await page.evaluate(() => window.localOnly());
  await page.getByText("Local draft", { exact: true }).waitFor();
  assert.equal(await page.locator(".tb-end .button").count(), 1);
  await page.evaluate(() => window.unregisterHall());
  await page.getByText("No editable objects in this scene.").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
