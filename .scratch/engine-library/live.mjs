import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const fixture = process.env.PREHOG_ENGINE_CHECKDIR ?? readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const refs = readFileSync(join(fixture, 'refs.json'), 'utf8')
import { clampDockWidth } from '../../engine-bridge/dock.ts'
import { gridHeight, swatchLayout, visibleItems } from '../../engine/src/library-geometry.ts'

const origin = 'http://localhost:3000'
const toggleModule = '/src/components/game-ui/EngineToggle.tsx'
const source = await (await fetch(origin + toggleModule)).text()
const sessionPath = source.match(/"([^"]*engine-bridge\/session.ts[^"]*)"/)?.[1]
assert.ok(sessionPath, 'Port 3000 must serve the shared Prehog checkout')
const browser = await chromium.launch({ channel: 'chrome' })

async function installHall(page) {
  // The synthetic document lacks Chrome's network metadata for Vite's LAN check.
  // Serve the HMR handshake locally; the game and sidebar modules still use port 3000.
  await page.routeWebSocket(/^ws:\/\/localhost:3000\/\?token=/, socket => {
    socket.send(JSON.stringify({ type: 'connected' }))
  })
  await page.route(origin + '/personal*', route => route.fulfill({
    contentType: 'text/html',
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
  }))
}

async function trackFrame(page) {
  await page.evaluate(() => {
    const gameFrame = document.querySelector('[data-game-frame]')
    window.samples = []
    function sample() {
      const sidebar = document.querySelector('.engine-sidebar')
      const rect = gameFrame.getBoundingClientRect()
      const effect = gameFrame.getAnimations()[0]?.effect
      window.samples.push({
        width: gameFrame.clientWidth,
        height: gameFrame.clientHeight,
        hallWidth: document.querySelector('.pp-viewport').clientWidth,
        hallHeight: document.querySelector('.pp-viewport').clientHeight,
        insets: [rect.top, innerWidth - rect.right, innerHeight - rect.bottom, rect.left],
        transform: getComputedStyle(gameFrame).transform,
        sameNode: gameFrame.querySelector('.pp-world') === window.gameNode,
        frameMs: effect?.getTiming().duration,
        from: effect?.getKeyframes()[0],
        sidebarMs: sidebar?.getAnimations().map(animation => animation.effect.getTiming().duration) ?? [],
      })
      requestAnimationFrame(sample)
    }
    sample()
  })
}

function clearSamples(page) {
  return page.evaluate(() => { window.samples.length = 0 })
}

async function verifyMotion(page, duration, direction, axis, startInsets) {
  const samples = await page.evaluate(() => window.samples)
  assert.ok(samples.every(sample => sample.sameNode && sample.transform === 'none'))
  if (!duration) {
    assert.ok(samples.every(sample => sample.frameMs === undefined && !sample.sidebarMs.length))
    return
  }
  const moving = samples.filter(sample => sample.frameMs === duration)
  const full = await page.evaluate(axis => axis === 'width' ? innerWidth : innerHeight, axis)
  assert.ok(moving.length > 1, 'Expected multiple real layout samples during motion')
  if (startInsets) {
    const { top, right, bottom, left } = moving[0].from
    assert.deepEqual([top, right, bottom, left].map(parseFloat), startInsets)
  }
  assert.ok(moving.some(sample => sample.sidebarMs.includes(duration)), 'Expected matching sidebar timing')
  assert.ok(moving.some((sample, index) => {
    const previous = moving[index - 1]
    const hallAxis = axis === 'width' ? 'hallWidth' : 'hallHeight'
    return previous && sample[axis] !== previous[axis] && sample[axis] < full
      && sample[hallAxis] !== previous[hallAxis]
      && sample.insets.some((inset, edge) => Math.abs(inset - previous.insets[edge]) > 0.01)
  }), 'Expected changing frame insets and hall layout during motion')
  assert.ok(direction * (moving.at(-1)[axis] - moving[0][axis]) > 0)
}

const viewport = { width: 1440, height: 940 }
const dockWidth = page => page.locator('.engine-sidebar').evaluate(node => node.clientWidth)
const dockSettled = (page, width) => page.waitForFunction(width =>
  document.querySelector('.engine-sidebar')?.clientWidth === width
  && !document.documentElement.getAnimations().length
  && !document.querySelector('[data-game-frame]').getAnimations().length, width)
const metrics = grid => grid.evaluate(node => {
  const style = getComputedStyle(node)
  const figure = node.parentElement.querySelector('figure')
  return {
    available: node.parentElement.clientHeight,
    width: node.clientWidth,
    columns: Number(node.dataset.columns),
    pitch: Number(node.dataset.pitch),
    grid: node.clientHeight,
    preview: figure?.clientHeight,
    previewFit: figure?.querySelector('img') && getComputedStyle(figure.querySelector('img')).objectFit,
    mounted: node.firstElementChild.childElementCount,
    start: Number(node.firstElementChild.firstElementChild?.dataset.libraryIndex),
    end: Number(node.firstElementChild.lastElementChild?.dataset.libraryIndex) + 1,
    scroll: node.scrollTop,
    gutter: style.scrollbarGutter,
  }
})
const activeIndex = grid => grid.evaluate(node => Number(node.ownerDocument.activeElement?.dataset.libraryIndex))
const lastByScroll = grid => grid.evaluate(node => { node.scrollTop = node.scrollHeight })
const withinWindow = (data, count) => {
  const { start, end } = visibleItems(count, data.columns, data.pitch, data.scroll, data.grid)
  assert.equal(data.start, start)
  assert.equal(data.end, end)
  assert.equal(data.mounted, end - start)
  assert.ok(data.mounted < count)
}

async function mockup(width) {
  const page = await browser.newPage({ viewport })
  try {
    await page.goto(new URL('./mockup.html?width=' + width, import.meta.url).href)
    return await page.evaluate(() => ({
      dock: panel.clientWidth, columns: cols, pitch: row, available: bodybox.clientHeight,
      grid: grid.clientHeight, preview: big.clientHeight, mounted: space.childElementCount,
      previewFit: getComputedStyle(big).objectFit,
    }))
  } finally {
    await page.close()
  }
}

const page = await browser.newPage({ viewport })
const errors = []
page.setDefaultTimeout(12_000)
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
const engine = page.getByRole('button', { name: 'Engine', exact: true })
const dock = page.frameLocator('.engine-sidebar')
const inspector = dock.getByRole('complementary', { name: 'Floor inspector' })
const library = dock.getByRole('button', { name: 'Asset library', exact: true })
const grip = page.getByRole('separator', { name: 'Resize library' })
const grid = inspector.locator('.swatches')
const swatch = index => grid.locator(`[data-library-index="${index}"]`)
const figure = inspector.locator('.library-preview')
const search = inspector.getByRole('textbox', { name: 'Search materials or tags' })
const waitForCatalog = () => page.waitForFunction(() => {
  const count = document.querySelector('.engine-sidebar')?.contentDocument
    ?.querySelector('.filters span')?.textContent
  return Number(count) > 157
})
const closed = () => grip.waitFor({ state: 'detached' }).then(() =>
  page.locator('.engine-sidebar').waitFor({ state: 'detached' }))

async function dragTo(widths) {
  const box = await grip.boundingBox()
  const start = box.x + 5
  const initial = await dockWidth(page)
  const offset = (await page.evaluate(() => document.documentElement.clientWidth)) - start - initial
  await page.mouse.move(start, 350)
  await page.mouse.down()
  const observed = []
  for (const width of widths) {
    const x = (await page.evaluate(() => document.documentElement.clientWidth)) - width - offset
    await page.mouse.move(x, 350, { steps: 4 })
    observed.push(await dockWidth(page))
  }
  await page.mouse.up()
  return observed
}

async function parity(width, count) {
  await dockSettled(page, width)
  const checkpoint = await mockup(width)
  const live = await metrics(grid)
  withinWindow(live, count)
  const geometry = swatchLayout(live.width)
  assert.equal(live.columns, geometry.columns)
  assert.equal(live.pitch, geometry.pitch)
  assert.equal(live.grid, gridHeight(count, geometry.columns, geometry.pitch, live.available))
  assert.equal(live.preview, live.available - live.grid - 10)
  assert.equal(live.previewFit, checkpoint.previewFit)
  assert.ok(await library.evaluate(button => {
    const { top, bottom } = button.getBoundingClientRect()
    return top >= 0 && bottom <= button.ownerDocument.defaultView.innerHeight
  }))
  assert.equal(checkpoint.dock, width)
  assert.equal(checkpoint.columns, live.columns)
  assert.equal(checkpoint.pitch, live.pitch)
  const chromeDifference = checkpoint.available - live.available
  assert.equal(chromeDifference, checkpoint.grid + checkpoint.preview - live.grid - live.preview,
    'Live controls account for the available-height difference')
  console.log(JSON.stringify({ width, mockup: checkpoint, live, chromeDifference }))
}

try {
  console.log('Google Chrome', browser.version())
  await installHall(page)
  await page.goto(origin + '/personal?parity=1#hall')
  await engine.waitFor()
  await trackFrame(page)
  await engine.click()
  await dock.getByRole('button', { name: 'Inspect', exact: true }).and(dock.locator('button:enabled')).waitFor()
  await dockSettled(page, 420)
  await verifyMotion(page, 160, -1, 'width')
  await library.click()
  await figure.waitFor()
  await waitForCatalog()
  const count = Number(await inspector.locator('.filters span').textContent())
  assert.ok(count > 157, 'Expected the real bundled and local textures')
  console.log('Chrome heights', await figure.evaluate(node => {
    const doc = node.ownerDocument
    const heights = (nodes) => Array.from(nodes, el => [el.className || el.tagName, el.clientHeight])
    return { outer: heights(doc.querySelector('main').children), floor: heights(node.closest('aside').children), controls: heights(node.closest('.library').children) }
  }))
  await parity(420, count)

  const initialSelection = await inspector.locator('.material-title span').first().textContent()
  const selected = () => grid.locator('[aria-pressed="true"]').evaluateAll(buttons => buttons.map(button => button.title))
  const initiallyPressed = await selected()
  await swatch(1).hover()
  assert.equal(await figure.locator('img').getAttribute('alt'), await swatch(1).getAttribute('aria-label'))
  assert.deepEqual(await selected(), initiallyPressed)
  await search.hover()
  assert.equal(await inspector.locator('.material-title span').first().textContent(), initialSelection)
  await swatch(0).focus()
  for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowDown')
  assert.ok(await activeIndex(grid) > 60)
  assert.equal(await figure.locator('img').getAttribute('alt'), await swatch(await activeIndex(grid)).getAttribute('aria-label'))
  withinWindow(await metrics(grid), count)
  await page.keyboard.press('End')
  assert.equal(await activeIndex(grid), count - 1)
  await page.keyboard.press('Home')
  assert.equal(await activeIndex(grid), 0)

  await lastByScroll(grid)
  await swatch(count - 1).waitFor()
  const endMetric = await metrics(grid)
  withinWindow(endMetric, count)
  assert.equal(endMetric.end, count)

  // Reflow an interior anchor, where neither layout hits the bottom clamp.
  await grid.evaluate(node => { node.scrollTop = Number(node.dataset.pitch) * 12 })
  await page.waitForFunction(() => {
    const view = document.querySelector('.engine-sidebar')?.contentDocument.querySelector('.swatches')
    return view?.querySelector('[data-library-index="84"]')
  })
  const before = await metrics(grid)
  const tracked = Math.floor(before.scroll / before.pitch) * before.columns
  assert.deepEqual(await dragTo([470, 520, 567]), [470, 520, 567])
  const release = await page.evaluate(() => document.documentElement.getAnimations().map(animation => animation.effect.getTiming().duration))
  assert.ok(release.includes(160), 'Snap animates for 160ms')
  await dockSettled(page, 560)
  const after = await metrics(grid)
  const first = Math.floor(after.scroll / after.pitch) * after.columns
  assert.ok(tracked >= first && tracked < first + after.columns, 'Leading asset stays in the first visible row')
  await search.fill('Tiny wood')
  await swatch(0).waitFor()
  assert.equal((await metrics(grid)).scroll, 0)
  const original = figure.locator('img')
  await original.evaluate(image => image.decode())
  assert.match(await original.getAttribute('src'), /^\/engine\/library\/image\//)
  await swatch(0).focus()
  assert.equal(await original.getAttribute('alt'), await swatch(0).getAttribute('aria-label'))
  await search.fill('zzzz-no-matches')
  await figure.getByText('No matching assets.', { exact: true }).waitFor()
  assert.equal(await grid.locator('button').count(), 0)
  await search.fill('')
  await swatch(0).waitFor()
  await parity(560, count)

  await swatch(0).click()
  const favorite = inspector.getByRole('button', { name: 'Favorite selected asset' })
  await favorite.click()
  const favorites = inspector.getByRole('button', { name: 'Favorites', exact: true })
  await favorites.click()
  assert.equal(await grid.locator('button').count(), 1)
  await inspector.getByRole('button', { name: 'Details', exact: true }).click()
  await inspector.getByRole('textbox', { name: 'Custom tags' }).fill('parity-test')
  await inspector.getByRole('button', { name: 'Details', exact: true }).click()
  await inspector.getByRole('button', { name: 'Library', exact: true }).click()
  await search.fill('parity-test')
  assert.equal(await grid.locator('button').count(), 1)
  await search.fill('')

  const feed = page.waitForResponse(response => response.url().includes('/engine/library/discover'), { timeout: 40_000 })
  await inspector.getByRole('button', { name: 'itch.io', exact: true }).click()
  assert.equal((await feed).status(), 200)
  const market = inspector.locator('.market .library-virtual')
  await market.locator('.pack').first().waitFor()
  const totalPacks = await market.evaluate(node => node.firstElementChild.clientHeight / Number(node.dataset.pitch))
  assert.ok(totalPacks > 10, 'Expected the real marketplace feed')
  withinWindow(await metrics(market), totalPacks)
  await lastByScroll(market)
  const lastPack = market.locator(`[data-library-index="${totalPacks - 1}"]`)
  await lastPack.waitFor()
  withinWindow(await metrics(market), totalPacks)
  assert.match(await lastPack.getByRole('link').getAttribute('href'), /^https:\/\//)
  const cover = lastPack.locator('img')
  assert.match(await cover.getAttribute('src'), /^https:\/\//)
  await cover.evaluate(image => image.decode())
  // Simulate a multi-upload response from an actual listing without importing into the shared catalog.
  const catalog = await fetch(origin + '/engine/library/catalog', {
    headers: { 'X-Prehog-Editor': '1' },
  }).then(response => response.json())
  const pack = catalog.find(pack => pack.title.includes('Tiny Texture Pack'))
  assert.ok(pack)
  await page.route(origin + '/engine/library/uploads?*', route => route.fulfill({
    json: [{ id: 1, filename: 'Standard.zip', size: 1048576 }, { id: 2, filename: 'Large.zip', size: 2097152 }],
  }))
  let importCalled = false
  await page.route(origin + '/engine/library/import?*', async route => {
    const request = route.request()
    assert.equal(request.method(), 'POST')
    assert.equal(new URL(request.url()).searchParams.get('upload'), '2')
    importCalled = true
    await route.fulfill({ json: { ...pack, uploadId: 2 } })
  })
  await lastPack.getByRole('button', { name: 'Import' }).click()
  await inspector.getByRole('button', { name: 'Large.zip · 2.0 MB' }).waitFor()
  await inspector.getByRole('button', { name: '← All packs' }).click()
  await market.locator('.pack').first().getByRole('button', { name: 'Import' }).click()
  await inspector.getByRole('button', { name: 'Large.zip · 2.0 MB' }).click()
  await inspector.getByText(`${pack.images.length} images · ${pack.title}`, { exact: true }).waitFor()
  assert.ok(importCalled)
  await page.unroute(origin + '/engine/library/uploads?*')
  await page.unroute(origin + '/engine/library/import?*')

  await clearSamples(page)
  assert.deepEqual(await dragTo([450, 320, 199]), [450, 320, 320])
  await closed()
  await verifyMotion(page, 130, 1, 'width')
  await engine.click()
  await dockSettled(page, 560)
  await library.click()
  await figure.waitFor()
  await waitForCatalog()
  assert.deepEqual(await dragTo([200]), [320])
  await dockSettled(page, 320)
  await parity(320, count)
  await grip.press('ArrowLeft')
  assert.equal(await dockWidth(page), 330)
  await grip.press('ArrowRight')
  assert.equal(await dockWidth(page), 320)
  await grip.press('End')
  assert.equal(await dockWidth(page), 648)
  await page.setViewportSize({ width: 1100, height: 940 })
  await dockSettled(page, 495)
  await page.setViewportSize(viewport)
  await dockSettled(page, 648)
  await grip.dblclick()
  await dockSettled(page, 420)
  await grip.press('End')
  await grip.press('Enter')
  assert.equal(await dockWidth(page), 420)
  assert.equal(await grip.getAttribute('aria-valuenow'), '420')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await dragTo([567])
  assert.equal(await page.evaluate(() => document.documentElement.getAnimations().length), 0)
  await dockSettled(page, 560)
  await grip.press('Home')
  await closed()
  assert.equal(await engine.evaluate(button => button === document.activeElement), true)
  await engine.press('Enter')
  await dockSettled(page, 560)
  await library.click()
  assert.ok(await library.evaluate(button => {
    const { top, bottom } = button.getBoundingClientRect()
    return top >= 0 && bottom <= button.ownerDocument.defaultView.innerHeight
  }))
  const sampled = await page.evaluate(() => window.samples)
  assert.ok(sampled.every(sample => sample.sameNode && sample.transform === 'none'))
  assert.ok(sampled.some(sample => sample.width === 1440 - 560 - 20 && sample.hallWidth === sample.width))
  await page.setViewportSize({ width: 600, height: 844 })
  await grip.waitFor({ state: 'detached' })
  await page.waitForFunction(() => document.querySelector('.engine-sidebar')?.contentDocument
    .querySelector('main').hasAttribute('data-bottom-dock'))
  assert.equal(await dockWidth(page), 600)
  await page.setViewportSize(viewport)
  await dockSettled(page, clampDockWidth(560, viewport.width))
  await library.click()
  await inspector.waitFor({ state: 'detached' })
  await page.evaluate(() => window.unregisterHall())
  await library.click()
  const standalone = dock.getByRole('complementary', { name: 'Asset library' })
  const firstAsset = standalone.locator('.swatches button').first()
  await firstAsset.hover()
  assert.equal(await standalone.locator('figure img').getAttribute('alt'), await firstAsset.getAttribute('aria-label'))
  await firstAsset.click()
  assert.equal(await firstAsset.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.evaluate(() => localStorage.getItem('prehog.engine.width')), '560')
  await page.reload()
  await grip.waitFor()
  await dockSettled(page, 560)
  assert.deepEqual(errors, [])
  console.log(`${count} real textures, ${totalPacks} real packs, zero console errors. Library and dock checks passed.`)
} finally {
  await browser.close()
}
