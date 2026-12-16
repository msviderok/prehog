import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const fixture = readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const refs = readFileSync(join(fixture, 'refs.json'), 'utf8')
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

const preview = dock => dock.locator('.library-preview')
const swatches = dock => dock.locator('.swatches button')
const exit = dock => dock.getByRole('button', { name: 'Exit engine mode' })
const engine = page => page.getByRole('button', { name: 'Engine', exact: true })
const library = dock => dock.getByRole('button', { name: 'Asset library', exact: true })
const dockOf = page => page.frameLocator('.engine-sidebar')
const engineClosed = page => page.locator('.engine-sidebar').waitFor({ state: 'detached' })
const frameSettled = page => page.waitForFunction(() => !document.querySelector('[data-game-frame]').getAnimations().length)

async function checkImage(figure, button) {
  const thumbnail = await button.locator('img').getAttribute('src')
  const expected = thumbnail.replace('/library/thumb/', '/library/image/')
  const label = await button.getAttribute('aria-label')
  const original = figure.locator('img')
  assert.equal(await original.getAttribute('src'), expected)
  assert.equal(await original.getAttribute('alt'), label)
}

async function measureMockup(viewport) {
  const page = await browser.newPage({ viewport })
  try {
    const path = new URL('./mockup.html', import.meta.url)
    await page.goto(path.href)
    await page.locator('#toggle').evaluate(button => button.click())
    const closeMs = await page.locator('aside').evaluate(sidebar => parseFloat(getComputedStyle(sidebar).transitionDuration) * 1000)
    await page.locator('aside').evaluate(sidebar => Promise.all(sidebar.getAnimations().map(animation => animation.finished)))
    await page.locator('#toggle').evaluate(button => button.click())
    const openMs = await page.locator('aside').evaluate(sidebar => parseFloat(getComputedStyle(sidebar).transitionDuration) * 1000)
    return { height: (await page.locator('figure').boundingBox()).height, openMs, closeMs }
  } finally {
    await page.close()
  }
}

async function checkLibrary(page, width) {
  const dock = dockOf(page)
  await library(dock).click()
  await dock.getByRole('complementary', { name: 'Floor inspector' }).waitFor()
  const tiles = swatches(dock)
  const figure = preview(dock)
  await tiles.nth(2).waitFor({ state: 'attached' })
  const selected = () => dock.locator('.swatches [aria-pressed="true"]').evaluateAll(buttons => buttons.map(button => button.title))
  const initialSelection = await selected()
  assert.ok(initialSelection.length)

  if (width === 390) {
    await tiles.nth(1).tap()
    await checkImage(figure, tiles.nth(1))
    assert.deepEqual(await selected(), [await tiles.nth(1).getAttribute('title')])
  } else {
    await tiles.nth(1).hover()
    await checkImage(figure, tiles.nth(1))
    assert.deepEqual(await selected(), initialSelection)
    await dock.getByRole('textbox', { name: 'Search materials or tags' }).hover()
    await tiles.first().focus()
    await page.keyboard.press('ArrowRight')
    await checkImage(figure, tiles.nth(1))
    assert.deepEqual(await selected(), initialSelection)
    const stored = () => figure.evaluate(node => node.ownerDocument.defaultView.localStorage.getItem('prehog.library.recent'))
    const beforeFocus = await stored()
    await tiles.nth(2).focus()
    await checkImage(figure, tiles.nth(2))
    assert.deepEqual(await selected(), initialSelection)
    assert.equal(await stored(), beforeFocus)
  }

  const height = (await figure.boundingBox()).height
  const inner = await figure.evaluate(node => node.ownerDocument.defaultView.innerHeight)
  const grid = dock.locator('.swatches')
  const gridBox = await grid.boundingBox()
  const previewBox = await figure.boundingBox()
  assert.equal(previewBox.x > gridBox.x + gridBox.width, inner <= 520)
  assert.ok(await grid.evaluate(node => {
    node.scrollTop = node.scrollHeight
    return node.scrollTop > 0 && node.clientHeight > 0
  }), 'Swatches keep their own scroll area')
  assert.ok(await library(dock).evaluate(button => {
    const { top, bottom } = button.getBoundingClientRect()
    return top >= 0 && bottom <= button.ownerDocument.defaultView.innerHeight
  }), 'Footer stays in the sidebar viewport after scrolling the swatches')
  await library(dock).click()
  await dock.getByRole('complementary', { name: 'Floor inspector' }).waitFor({ state: 'detached' })
  await library(dock).click()
  await figure.waitFor({ state: 'attached' })

  if (width > 720) {
    const search = dock.getByRole('textbox', { name: 'Search materials or tags' })
    await search.fill('Tiny wood')
    await tiles.first().waitFor({ state: 'attached' })
    await checkImage(figure, tiles.first())
    const src = await figure.locator('img').getAttribute('src')
    assert.match(src, /^\/engine\/library\/image\//)
    await figure.locator('img').evaluate(img => img.decode())
    await search.fill('zzzz-no-matches')
    await figure.getByText('No preview', { exact: true }).waitFor()
    await search.fill('Tiny wood')
    const next = tiles.nth(1)
    const failingSrc = (await next.locator('img').getAttribute('src')).replace('/thumb/', '/image/')
    await page.route(origin + failingSrc, route => route.fulfill({ contentType: 'image/png', body: 'invalid image' }))
    await next.focus()
    await figure.getByText('Preview unavailable', { exact: true }).waitFor()
    await page.unroute(origin + failingSrc)
    await search.fill('')
    await figure.locator('img').evaluate(img => img.decode())
  }
  return { height, inner }
}

try {
  console.log('Google Chrome', browser.version())
  for (const width of [1280, 600, 390]) {
    const viewport = { width, height: 844 }
    const page = await browser.newPage({ viewport, hasTouch: width === 390 })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    try {
      await installHall(page)
      await page.goto(origin + '/personal?parity=1#hall')
      await engine(page).waitFor()
      await trackFrame(page)
      await engine(page).click()
      const dock = dockOf(page)
      await exit(dock).waitFor()
      await frameSettled(page)
      const axis = width > 720 ? 'width' : 'height'
      await verifyMotion(page, 160, -1, axis)
      const live = await checkLibrary(page, width)
      const mockup = await measureMockup(viewport)
      assert.equal(mockup.openMs, 160)
      assert.equal(mockup.closeMs, 130)
      assert.equal(live.height, 160, `Expected a 160px preview at ${width} × ${viewport.height}`)
      assert.equal(live.height, mockup.height)
      let dockedInsets
      if (width > 720) {
        await dock.getByRole('button', { name: 'Tablet' }).click()
        await page.waitForFunction(() => document.querySelector('[data-game-frame]').clientWidth === 768)
        await dock.getByRole('button', { name: 'Phone' }).click()
        await page.waitForFunction(() => document.querySelector('[data-game-frame]').clientWidth === 390)
        dockedInsets = await page.locator('[data-game-frame]').evaluate(node => {
          const { top, right, bottom, left } = node.getBoundingClientRect()
          return [top, innerWidth - right, innerHeight - bottom, left]
        })
      }
      await clearSamples(page)
      await exit(dock).click()
      await engineClosed(page)
      await verifyMotion(page, 130, 1, axis, dockedInsets)
      assert.equal(page.url(), origin + '/personal?parity=1#hall')
      console.log(`${width}px — live ${live.height}px, mockup ${mockup.height}px, 160ms in / 130ms out; ${live.inner}px sidebar viewport`)

      if (width > 720) {
        await engine(page).click()
        await exit(dock).waitFor()
        await frameSettled(page)
        const iframe = await page.locator('.engine-sidebar').elementHandle()
        await exit(dock).evaluate(button => button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true })))
        await page.waitForFunction(() => document.querySelector('.engine-sidebar')?.inert)
        await engine(page).evaluate(button => button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true })))
        await frameSettled(page)
        assert.ok(await iframe.evaluate(node => node.isConnected && !node.inert))
        await exit(dock).press('Enter')
        await engineClosed(page)
        for (const mode of ['reduce', 'keyboard']) {
          await page.emulateMedia({ reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' })
          await clearSamples(page)
          if (mode === 'keyboard') await engine(page).press('Enter')
          else await engine(page).click()
          await exit(dock).waitFor()
          if (mode === 'keyboard') await exit(dock).press('Enter')
          else await exit(dock).click()
          await engineClosed(page)
          await verifyMotion(page, 0)
        }
        await page.evaluate(() => window.unregisterHall())
        await engine(page).click()
        await exit(dock).waitFor()
        await frameSettled(page)
        await library(dock).click()
        await dock.getByRole('complementary', { name: 'Asset library' }).waitFor()
        const asset = swatches(dock).nth(1)
        await asset.hover()
        await checkImage(preview(dock), asset)
        assert.equal(await asset.getAttribute('aria-pressed'), 'false')
        await asset.click()
        assert.equal(await asset.getAttribute('aria-pressed'), 'true')
        await exit(dock).click()
        await engineClosed(page)
      }
      assert.deepEqual(errors, [])
    } finally {
      await page.close()
    }
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 500 }, reducedMotion: 'reduce' })
  try {
    await installHall(page)
    await page.goto(origin + '/personal?parity=1#hall')
    await engine(page).click()
    const dock = dockOf(page)
    await dock.getByRole('button', { name: 'Inspect', exact: true }).and(dock.locator('button:enabled')).waitFor()
    await library(dock).click()
    const figures = preview(dock)
    const expected = 115
    for (const width of [1280, 600, 1280]) {
      await page.setViewportSize({ width, height: 500 })
      await page.waitForFunction(width => {
        const sidebar = document.querySelector('.engine-sidebar')
        return sidebar?.contentDocument?.querySelector('main')
          ?.hasAttribute('data-bottom-dock') === (width <= 720)
      }, width)
      const height = (await figures.boundingBox()).height
      assert.ok(Math.abs(height - expected) < 0.5, `Expected ${expected}px preview at ${width} × 500, got ${height}px`)
      console.log(`${width} × 500 — live ${height}px, expected ${expected}px`)
    }
  } finally {
    await page.close()
  }
  console.log('Layout, input, library and console assertions passed')
} finally {
  await browser.close()
}
