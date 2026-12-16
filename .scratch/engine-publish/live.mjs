import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const origin = "http://localhost:3000";
const toggleModule = "/src/components/game-ui/EngineToggle.tsx";
const hallModule = "/src/routes/_authed/personal/-hall/";
const toggleSource = await (await fetch(origin + toggleModule)).text();
const solidRenderer = toggleSource.match(/"([^"]*solid-js_web\.js[^"]*)"/)?.[1];
assert.ok(solidRenderer, "Port 3000 must serve the Prehog dev checkout");
const publishingSource = await (await fetch(origin + hallModule + "publishing.ts")).text();
const convexValues = publishingSource.match(/"([^"]*convex_values\.js[^"]*)"/)?.[1];
assert.ok(convexValues, "The Vite dev server must resolve Convex");
const image = readFileSync(new URL("../../src/routes/_authed/tour/-assets/Brick_17-128x128.png", import.meta.url));
const hash = createHash("sha256").update(image).digest("hex");
const pack = {
  id: "123-456", title: "Fixture pack", creator: "Fixture artist", filename: "fixture.zip",
  source: "https://fixture.itch.io/tiles", uploadId: 456,
  images: [{ file: "Fixture brick.png", sha256: hash, width: 128, height: 128 }],
};
const original = "Wood_13-256x256.png";
const hosted = "https://fixture.ufs.sh/f/fixture";
const broken = "https://fixture.ufs.sh/f/offline";
const refs = {
  root: "div", vp: "div", world: "div", pop: "div", popT: "span", popS: "span",
  popD: "p", popK: "button", popC: "span", toast: "div", toastT: "b", toastD: "span",
  pad: "div", secrets: "div", secN: "span", goto: "select", note: "dialog", noteE: "span",
  noteT: "h2", noteSlots: "div", tvd: "dialog", tvT: "h2", screen: "div", cv: "canvas",
  tvimg: "img", slotflash: "div", playB: "button", ejectB: "button", fsB: "button",
  muteB: "button", muteL: "span", tapes: "ol",
};

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, reducedMotion: "reduce" });
const page = await context.newPage();
page.setDefaultTimeout(10_000);
const errors = [];
page.on("response", (response) => { if (response.status() >= 400) errors.push(response.status() + " " + response.url()); });
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
await page.routeWebSocket(/^ws:\/\/localhost:3000\/\?token=/, (socket) => socket.send(JSON.stringify({ type: "connected" })));
const proof = { revision: "a".repeat(64), licenseEvidence: ["CC0"], notices: [], truncated: false };
await page.route(origin + "/engine/library/catalog*", (route) => route.fulfill({ json: [pack] }));
await page.route(origin + "/engine/library/evidence*", (route) => route.fulfill({ json: proof }));
await page.route(origin + "/engine/library/*/" + hash, (route) => route.fulfill({ contentType: "image/png", body: image }));
await page.route(hosted, (route) => route.fulfill({ contentType: "image/png", body: image }));
await page.route(broken, (route) => route.fulfill({ contentType: "image/png", body: "not an image" }));
await page.route(origin + "/personal*", (route) => route.fulfill({
  contentType: "text/html",
  body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <div id="test"></div><div data-game-frame class="contents"><main class="w-screen h-screen">
    <div class="pp-root"><div tabindex="0" class="pp-viewport"><div class="pp-world"></div></div></div>
    </main></div><script type="module">
    import '/src/styles/index.css'
    import {EngineToggle} from '${toggleModule}'
    import {render} from '${solidRenderer}'
    import {ConvexError} from '${convexValues}'
    import {getFunctionName} from '/@id/convex/server'
    import {createHallEngine} from '${hallModule}engine.ts'
    import {connectHallPublishing} from '${hallModule}publishing.ts'
    import '${hallModule}personal.css'
    import {assets} from '/src/routeAssets.gen.ts'
    import {bundledFloor} from '/engine-bridge/bundled-floor.ts'
    const refs = Object.fromEntries(Object.entries(${JSON.stringify(refs)}).map(([key, tag]) => [key, document.createElement(tag)]))
    Object.assign(refs, {root:document.querySelector('.pp-root'),vp:document.querySelector('.pp-viewport'),world:document.querySelector('.pp-world')})
    window.hall = createHallEngine(refs, {onExit(){}})
    const textures = bundledFloor.map(name => assets['/_authed/tour/'][name])
    const settings = {tile:256,opacity:100,hue:120}
    const original = {asset:{kind:'bundled',name:'${original}'},settings}
    const saved = JSON.parse(sessionStorage.getItem('draft-fixture') ?? 'null')
    let draft = saved?.draft ?? null
    let draftView = saved?.view
    let history = Array.from({length:36}, (_, index) => ({
      revision:36-index,date:Date.UTC(2026,11,15),floor:original,
    }))
    let player = null
    let subscriber
    let allowed = false
    window.fixture = {
      calls: [], subscribes: 0, latest: () => player, emit: (floor) => { player = floor; subscriber?.(floor) },
      authorize: () => { allowed = true },
    }
    const client = {
      onUpdate(ref, args, update) {
        if (getFunctionName(ref) !== 'hallPublishing:live' || Object.keys(args).length) throw Error('Unexpected subscription')
        window.fixture.subscribes++
        subscriber = update
        update(player)
        return () => { subscriber = undefined }
      },
      async query(ref, args) {
        const method = getFunctionName(ref).split(':')[1]
        window.fixture.calls.push({method})
        if (!allowed) throw new ConvexError('Admin access required.')
        if (method === 'state') return {uploadConfigured:true,head:history[0].revision,draft}
        if (method === 'history') {
          return history.filter(row => args.before === undefined || row.revision < args.before).slice(0,30)
            .map(({floor,...metadata}) => metadata)
        }
        if (method === 'load') return {draft,floor:draftView}
        throw Error('Unexpected query '+method)
      },
      async action(ref, args) {
        if (getFunctionName(ref) !== 'hallUpload:save') throw Error('Unexpected action')
        if (!allowed) throw new ConvexError('Admin access required.')
        if (args.expectedDraft !== (draft?.version ?? 0)) throw Error('Stale fixture draft')
        window.fixture.calls.push({method:'save',size:args.bytes?.byteLength,material:args.input.material.name})
        const {name,...settings} = args.input.material
        draft = {...args.input,version:args.expectedDraft+1,updatedAt:Date.UTC(2026,11,15)}
        draftView = {settings,asset:args.bytes ? {kind:'upload',url:'${hosted}'} : {kind:'bundled',name}}
        sessionStorage.setItem('draft-fixture',JSON.stringify({draft,view:draftView}))
        return draft
      },
      async mutation(ref, args) {
        const method = getFunctionName(ref).split(':')[1]
        if (!allowed || !args.confirmed || history[0].revision !== args.expectedHead) throw Error('Invalid fixture mutation')
        if (method === 'publish' && draft.version !== args.expectedDraft) throw Error('Wrong draft')
        window.fixture.calls.push({method})
        const floor = method === 'publish' ? draftView : history.find(row => row.revision === args.revision).floor
        const revision = args.expectedHead + 1
        history.unshift({floor,revision,date:Date.UTC(2026,11,15)})
        window.fixture.emit(floor)
        return revision
      },
    }
    // Simulate only the authenticated transport. Render the real host, hall, bridge and editor.
    window.unregisterHall = connectHallPublishing(client,refs.vp,refs.world.querySelector('.pp-floor'),textures,true)
    render(EngineToggle, document.getElementById('test'))
    </script>`,
}));

const dock = page.frameLocator(".engine-sidebar");
const inspector = dock.getByRole("complementary", { name: "Floor inspector" });
const button = (name) => dock.getByRole("button", { name, exact: true });
const pub = inspector.locator(".pub");
const history = pub.getByRole("region", { name: "Revision history" });
const status = (text) => pub.getByRole("status").getByText(text, { exact: true }).waitFor();
const editor = page.getByRole("button", { name: "Engine", exact: true });
const grip = page.getByRole("separator", { name: "Resize library" });
const styled = (value) => page.waitForFunction((value) =>
  document.querySelector(".pp-floor").style.getPropertyValue("--pp-img-wood").includes(value) &&
  (value !== "" || document.querySelector(".pp-floor").style.getPropertyValue("--pp-img-wood") === ""), value);
const writes = () => page.evaluate(() => window.fixture.calls.filter(({ method }) => ["save", "publish", "rollback"].includes(method)));
const openInspector = async () => { await button("Asset library").click(); await inspector.waitFor(); };
const publishPanel = () => button("Publishing").click();

async function resize(width) {
  if (width === 420) await grip.press("Enter");
  else {
    const box = await grip.boundingBox();
    const current = await page.locator(".engine-sidebar").evaluate((node) => node.clientWidth);
    const x = box.x + box.width / 2;
    await page.mouse.move(x, 400);
    await page.mouse.down();
    await page.mouse.move(x + current - width, 400, { steps: 4 });
    await page.mouse.up();
  }
  await page.waitForFunction((expected) => document.querySelector(".engine-sidebar").clientWidth === expected, width);
}

function dimensions(node) {
  const css = getComputedStyle(node);
  const row = node.querySelector(".pub-row");
  const actions = node.querySelectorAll(".pub-row")[1];
  return {
    width: node.getBoundingClientRect().width,
    gap: parseFloat(css.gap),
    padding: parseFloat(css.padding),
    actionHeight: actions.querySelector("button").getBoundingClientRect().height,
    containerWidth: node.ownerDocument.querySelector("aside").getBoundingClientRect().width,
    rowGap: parseFloat(getComputedStyle(row).gap),
    overflow: node.scrollWidth > node.clientWidth,
  };
}

try {
  await page.goto(origin + "/personal?publishing-fixture=1");
  await editor.waitFor();
  assert.equal(await page.evaluate(() => window.fixture.subscribes), 1);
  await styled("");
  await page.evaluate((url) => window.fixture.emit({ settings: {tile:96,opacity:80,hue:0}, asset:{kind:"upload",url} }), hosted);
  await styled(hosted);
  await page.evaluate((url) => window.fixture.emit({ settings:{tile:96,opacity:80,hue:0},asset:{kind:"upload",url} }), broken);
  await styled("");

  await editor.click();
  await openInspector();
  await publishPanel();
  await status("Admin access required.");
  assert.equal(await button("Save draft").isDisabled(), true);
  await page.evaluate(() => window.fixture.authorize());
  await button("Back").click();
  await publishPanel();
  await status("Save a draft to publish.");
  await page.evaluate((name) => {
    const data = { type: "publishing.request", method: "save", id: 123, args: {
      expectedDraft: 0, input: {material: {name, tile: 256, opacity: 100, hue: 120}},
    } };
    const frame = document.querySelector(".engine-sidebar");
    window.dispatchEvent(new MessageEvent("message", { data, origin: location.origin, source: window }));
    window.dispatchEvent(new MessageEvent("message", { data, origin: "https://other.example", source: frame.contentWindow }));
  }, original);
  assert.equal((await writes()).length, 0);

  const mock = await context.newPage();
  await mock.goto(new URL("./mockup.html", import.meta.url).href);
  await mock.addStyleTag({ content: "aside { transition: none !important; }" });
  for (const width of [420, 320, 560]) {
    await resize(width);
    await mock.locator("main").evaluate((main, width) => main.style.setProperty("--w", width + "px"), width);
    await mock.waitForFunction((width) => document.querySelector("aside").clientWidth === width, width);
    const expected = await mock.locator(".pub").evaluate(dimensions);
    const actual = await pub.evaluate(dimensions);
    assert.deepEqual(actual, expected);
    console.log(`Chrome ${width}px parity ${JSON.stringify(actual)}`);
  }
  await mock.close();
  assert.ok(await history.locator("button").count() < 10);
  await history.evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await page.waitForFunction(() => document.querySelector(".engine-sidebar").contentDocument
    .querySelector(".pub-history").firstElementChild.clientHeight === 36 * 38);
  await history.evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await history.getByRole("button", { name: "Roll back to revision 1", exact: true }).waitFor();

  await button("Back").click();
  const search = inspector.getByRole("textbox", { name: "Search materials or tags" });
  await search.fill("Fixture brick");
  const swatch = inspector.locator(".swatches button").first();
  await swatch.hover();
  assert.equal((await writes()).length, 0);
  await swatch.click();
  await styled(hash);
  await publishPanel();
  await status("Review credits before publishing.");
  assert.equal(await button("Save draft").isDisabled(), true);
  const review = { creator: "Fixture artist", license: "CC0", attribution: "Fixture credit", evidence: proof.revision };
  await page.evaluate(({ pack, review }) => localStorage.setItem("prehog.library.review.v1." + pack.id, JSON.stringify(review)), { pack, review });
  await status("Save a draft to publish.");
  await button("Save draft").click();
  await status("Draft saved.");
  assert.deepEqual(await writes(), [{ method: "save", size: image.length, material: "local:123-456:" + hash }]);

  await page.reload();
  await grip.waitFor();
  await page.evaluate(() => window.fixture.authorize());
  await openInspector();
  await publishPanel();
  await button("Load draft").click();
  await status("Draft loaded.");
  await styled(hosted);
  await button("Publish").click();
  assert.equal(await button("Cancel").evaluate((node) => node === node.ownerDocument.activeElement), true);
  await button("Cancel").press("Escape");
  assert.equal(await button("Publish").evaluate((node) => node === node.ownerDocument.activeElement), true);
  assert.equal((await writes()).length, 0);
  await button("Publish").click();
  proof.revision = "b".repeat(64);
  await button("Confirm").click();
  await status("Review credits before publishing.");
  assert.equal((await writes()).length, 0);

  proof.revision = review.evidence;
  await button("Back").click();
  await publishPanel();
  await button("Publish").click();
  await button("Confirm").click();
  await status("Published as revision 37.");
  await button("Back").click();
  await button("Reset").click();
  await styled(original);
  await button("Exit engine mode").click();
  await editor.waitFor();
  await styled(hosted);
  assert.equal(await page.evaluate(() => window.fixture.subscribes), 1);

  await editor.click();
  await openInspector();
  await publishPanel();
  await history.getByRole("button", { name: "Roll back to revision 36", exact: true }).click();
  await button("Confirm").click();
  await status("Restored as revision 38.");
  await button("Exit engine mode").click();
  await styled(original);
  assert.deepEqual((await writes()).map(({ method }) => method), ["publish", "rollback"]);
  assert.deepEqual(errors, []);
  console.log("Chrome " + browser.version() + ": live, fallback, draft reload, stale credits, confirmation and rollback passed. Zero console errors.");
} catch (error) {
  if (errors.length) console.error(errors);
  console.error(await page.evaluate(() => {
    const node = document.querySelector(".engine-sidebar")?.contentDocument.querySelector(".pub-history");
    return { calls: window.fixture?.calls, scroll: node && [node.clientHeight, node.scrollHeight, node.scrollTop], count: node?.querySelectorAll("button").length };
  }));
  throw error;
} finally {
  await browser.close();
}
