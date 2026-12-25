#!/usr/bin/env node
// Look at the running game without the waiting. The player is put at a place instead of walking there,
// one page serves every place, sizes run side by side, and no wait is a fixed time.
//
//   pnpm look --at wardrobe                        one picture
//   pnpm look --at all --size desktop,phone        every encounter in both sizes
//   pnpm look --at pet --eval 'document.title'     and the answer to a question
//
// For a longer check, import from here: launch, open, stand, settled, cases.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE ?? 'http://localhost:3000'

export const sizes = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024, touch: true },
  phone: { width: 390, height: 844, touch: true, dpr: 2 },
  short: { width: 375, height: 640, touch: true, dpr: 2 },
  side: { width: 844, height: 390, touch: true, dpr: 2 },
}

export const launch = () =>
  chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  })

/** A guest in the game, ready to play. Errors the page reports are collected in `page.errors`. */
export async function open(browser, options = {}) {
  const { size = 'desktop', at, path = '/main', base = BASE, storage, session, hmr = false, ...rest } = options
  if (typeof size === 'string' && !Object.hasOwn(sizes, size))
    throw new Error(`Unknown size "${size}". Choose from: ${Object.keys(sizes).join(', ')}`)
  const { width, height, touch = false, dpr = 1 } = sizes[size] ?? size
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: dpr,
    permissions: ['microphone', 'camera'],
    ...rest,
  })
  try {
    await context.addInitScript(
      (stores) => {
        for (const [name, values] of Object.entries(stores))
          for (const key in values) if (window[name].getItem(key) === null) window[name].setItem(key, values[key])
      },
      {
        localStorage: { 'prehog:guest': '1', 'prehog.touchHintSeen': '1', ...storage },
        sessionStorage: { ...session },
      },
    )
    // Others edit the same checkout. Their hot updates must not reload a page in the middle of a check.
    if (!hmr)
      await context.routeWebSocket(
        (url) => url.host === new URL(base).host,
        () => {},
      )
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    page.errors = []
    page.on('pageerror', (error) => page.errors.push(error.message))
    page.on('console', (message) => message.type() === 'error' && page.errors.push(message.text()))

    const url = new URL(path, base)
    url.searchParams.set('loader', 'off')
    await page.goto(url.href, { waitUntil: 'commit' })
    const state = await page.waitForFunction(
      () => {
        const boot = document.getElementById('boot')
        if (boot?.querySelector('[data-retry]:not([hidden])')) return 'failed'
        return boot?.hidden && document.querySelector('.player[data-me]') && 'ready'
      },
      undefined,
      { timeout: 30_000 },
    )
    if ((await state.jsonValue()) === 'failed') throw new Error(`The game did not load.\n${page.errors.join('\n')}`)
    if (at !== undefined) await stand(page, at)
    return page
  } catch (error) {
    await context.close()
    throw error
  }
}

const encounters = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.marker[data-layout-id]')].map((node) => node.dataset.layoutId))

/** Put the player at an encounter ('wardrobe') or at a point of the scene ({ x: 50, y: 94 }). Needs a dev build. */
export async function stand(page, place) {
  const ids = await encounters(page)
  const id =
    typeof place === 'string' ? ids.find((known) => known === place || known === `encounter-${place}`) : undefined
  if (typeof place === 'string' && !id) throw new Error(`No encounter "${place}" here. There are: ${ids.join(', ')}`)
  const moved = await page.evaluate(
    (detail) => !dispatchEvent(new CustomEvent('prehog:teleport', { detail, cancelable: true })),
    id ?? place,
  )
  if (!moved) throw new Error('Teleport failed. Check the dev build, player lock and destination.')
  if (id) await page.locator(`.marker[data-layout-id="${id}"][data-collided="1"]`).waitFor({ state: 'attached' })
}

/**
 * Resolves when everything that moves and then stops has stopped, and nobody is halfway through a sentence.
 * It skips to that end instead of waiting for it. When the motion is what you check, pass `{ skip: false }`.
 * Endless loops, like idling, don't count.
 */
export async function settled(page, { skip = true, max = 6000 } = {}) {
  // Playwright owns the timeout so it still fires if the page stops producing frames.
  const state = await page.evaluateHandle(() => ({ quiet: 0 }))
  try {
    await page.waitForFunction(
      ({ state: frames, skip: fastForward }) => {
        const moving = document
          .getAnimations()
          .filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
        const talking = document.querySelectorAll('[data-encounter-ui] .balloon:not(.ready)')
        if (fastForward) {
          for (const animation of moving) animation.finish()
          // The choices stay disabled briefly after the final letter appears.
          for (const balloon of talking)
            if (balloon.querySelector('.ch:not(.v), .site-unsaid:not(:empty)')) balloon.click()
        }
        // Helper tips enable Q and Escape together, a little after the text appears.
        const waiting = document.querySelector('[data-encounter-ui] .lit .balloon.ready .choice.mute:disabled')
        frames.quiet = moving.length || talking.length || waiting ? 0 : frames.quiet + 1
        return frames.quiet >= 6
      },
      { state, skip },
      { timeout: Math.max(1, max) },
    )
  } finally {
    await state.dispose()
  }
}

/** Independent checks, a few at a time. Each gets `ok(what, value)`. Closes the browser and sets the exit code. */
export async function cases(browser, parts, { parallel = 6, only = process.argv.slice(2) } = {}) {
  let failed = 0
  const queue = Object.entries(parts).filter(([name]) => !only.length || only.includes(name))
  const next = async () => {
    for (let part = queue.shift(); part; part = queue.shift()) {
      const [name, check] = part
      const ok = (what, value, note = '') => {
        if (!value) failed++
        console.log(`${value ? 'ok  ' : 'FAIL'} ${name}: ${what}${value ? '' : ` ${JSON.stringify(note)}`}`)
      }
      try {
        await check(ok)
      } catch (error) {
        ok(String(error).split('\n').slice(0, 4).join(' | '), false)
      }
    }
  }
  try {
    if (!Number.isInteger(parallel) || parallel < 1) throw new Error('Expected a positive number of workers')
    if (!queue.length || only.some((name) => !Object.hasOwn(parts, name)))
      throw new Error(`Invalid check selection. Available: ${Object.keys(parts).join(', ')}`)
    await Promise.all(Array.from({ length: Math.min(parallel, queue.length) }, next))
  } finally {
    await browser.close()
  }
  console.log(failed ? `${failed} failed` : 'all good')
  process.exitCode = failed ? 1 : 0
}

async function main() {
  const { values } = parseArgs({
    options: {
      at: { type: 'string' },
      size: { type: 'string', default: 'desktop' },
      out: { type: 'string', default: '.scratch/shots' },
      eval: { type: 'string' },
      base: { type: 'string', default: BASE },
    },
  })
  mkdirSync(values.out, { recursive: true })
  const browser = await launch()
  try {
    await Promise.all(
      values.size.split(',').map(async (size) => {
        const page = await open(browser, { size, base: values.base })
        const places = values.at === 'all' ? await encounters(page) : (values.at?.split(',') ?? [undefined])
        for (const place of places) {
          if (place !== undefined) await stand(page, place)
          await settled(page)
          const file = resolve(values.out, `${size}-${(place ?? 'start').replace('encounter-', '')}.png`)
          await page.screenshot({ path: file })
          console.log(file)
          if (values.eval) console.log(JSON.stringify(await page.evaluate(values.eval)))
        }
        if (page.errors.length) console.log(`${size}: errors on the page\n${[...new Set(page.errors)].join('\n')}`)
      }),
    )
  } finally {
    await browser.close()
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
