// The game loading screen. Inlined as-is into the first HTML response, so it paints and counts
// before any app code has arrived. No imports, no build step. The app talks to it via lib/boot.ts.
;(() => {
  const root = document.getElementById('boot')
  if (!root) return

  const VARIANTS = ['street', 'sign', 'shutter']
  const BAG_KEY = 'prehog:loader-bag'
  const FILES_KEY = 'prehog:loader-files'
  const OUTFIT_KEY = 'prehog:loader-outfit'
  const SPOT_KEY = 'prehog:loader-spot:v2'
  const RUN_MS = 1100 // Even an instant load plays the whole run.
  const HOLD_MS = 300
  const PLAYER_WAIT_MS = 1000
  const REVEAL_MS = 950
  const STALL_MS = 8000
  const WAVE_EVERY_MS = 14000

  const store = {
    get: (key) => {
      try {
        return localStorage.getItem(key)
      } catch {
        return null
      }
    },
    set: (key, value) => {
      try {
        localStorage.setItem(key, value)
      } catch {}
    },
  }

  const saved = (key) => {
    try {
      return JSON.parse(store.get(key))
    } catch {
      return null
    }
  }

  // Deal the pictures like cards: see them all before one repeats, never the same twice in a row.
  function deal(asked) {
    if (VARIANTS.includes(asked)) return asked
    const [last = '', rest = ''] = (store.get(BAG_KEY) ?? '').split('|')
    let bag = rest.split(',').filter((name) => VARIANTS.includes(name))
    if (!bag.length) {
      bag = [...VARIANTS]
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[bag[i], bag[j]] = [bag[j], bag[i]]
      }
      if (bag[0] === last) bag.push(bag.shift())
    }
    const next = bag.shift()
    store.set(BAG_KEY, `${next}|${bag.join(',')}`)
    return next
  }

  const STEPS = [
    { id: 'files', title: 'Unpacking the game', unit: 'files', share: 0.6 },
    { id: 'spot', title: 'Finding your spot', share: 0.08 },
    { id: 'outfits', title: 'Dressing the hedgehogs', unit: 'outfits', share: 0.1 },
    { id: 'pictures', title: 'Hanging up the street', unit: 'pictures', share: 0.22 },
  ]
  const DEFAULT_LOOKS = {
    walk: { sheet: 'var(--walk)', steps: 11, ms: '900ms' },
    wave: { sheet: 'var(--wave)', steps: 26, ms: '2200ms' },
    idle: { sheet: 'var(--idle)', steps: 86, ms: '7000ms' },
  }
  const progress = {}
  let bytes = 0
  let lastFileAt = 0
  let knownFiles = Number(store.get(FILES_KEY)) || 0
  let variant, skipReveal, shown, state, lastProgressAt, frame, lastFrame, timer
  let signingIn = false
  let hadSignIn = false
  let byCard = false
  let spot, act, actedAt, actMs, movedAt
  let idleReady = false
  const waiting = []

  const WALLS = [
    'oklch(.8 .06 130)',
    'oklch(.76 .085 256)',
    'oklch(.83 .08 300)',
    'oklch(.9 .07 75)',
    'oklch(.55 .12 33)',
    'oklch(.86 .06 245)',
  ]
  const AWNINGS = [
    'oklch(.57 .09 130)',
    'oklch(.65 .14 256)',
    'oklch(.62 .12 300)',
    'oklch(.78 .141 73.61)',
    'oklch(.42 .1 30)',
    'oklch(.6 .1 230)',
  ]
  function facade(i) {
    const x = i * 200
    const top = [14, 0, 30, 8, 0, 22][i]
    const door = x + (i % 2 ? 22 : 128)
    const shop = x + (i % 2 ? 88 : 20)
    return `<path d="M${x} 300V${top}H${x + 200}V300Z" fill="${WALLS[i]}"/>
      <rect x="${x + 34}" y="${top + 22}" width="52" height="60" fill="oklch(.95 .03 245)"/>
      <rect x="${x + 114}" y="${top + 22}" width="52" height="60" fill="oklch(.95 .03 245)"/>
      <path d="M${x + 60} ${top + 22}v60M${x + 140} ${top + 22}v60M${x + 26} ${top + 86}h148" fill="none"/>
      <rect x="${shop}" y="182" width="92" height="78" rx="7" fill="oklch(.96 .03 80)"/>
      <path d="M${door} 300V200q0-18 25-18t25 18v100Z" fill="oklch(.75 .12 70)"/><path d="M${door + 35} 246h7" fill="none"/>
      <path d="M${x + 22} 118h156l16 46v12h-188v-12Z" fill="${AWNINGS[i]}"/><path d="M${x + 6} 164h188" fill="none"/>`
  }

  // How far the street slides past, in window widths, over one full load.
  const STROLL = 0.6

  const words = (extra = '') =>
    `<h1 data-title></h1>${extra}<p data-count></p><button type="button" data-retry hidden>Try again</button>`

  const markup = {
    street(wide) {
      const count = wide ? 10 : 5
      const houses = Array.from(
        { length: count },
        (_, i) => `<g transform="translate(${(i - (i % 6)) * 200})">${facade(i % 6)}</g>`,
      ).join('')
      const svg = (name) =>
        `<svg class="${name}" viewBox="0 0 ${count * 200} 300" preserveAspectRatio="none">${houses}</svg>`
      return `<div class="floor unpainted"></div>${svg('pencil')}
        <div class="painted" data-painted><div class="floor"></div>${svg('ink')}</div>
        <div class="words">${words()}</div>`
    },
    sign(wide, short) {
      const H = short ? 230 : wide ? 340 : 520
      const rows = short ? 3 : wide ? 5 : 8
      const [L, T, R, B] = [26, 28, 674, H - 26]
      const bulbs = []
      for (let i = 0; i < 10; i++) bulbs.push([L + ((R - L) * i) / 10, T])
      for (let i = 0; i < rows; i++) bulbs.push([R, T + ((B - T) * i) / rows])
      for (let i = 0; i < 10; i++) bulbs.push([R - ((R - L) * i) / 10, B])
      for (let i = 0; i < rows; i++) bulbs.push([L, B - ((B - T) * i) / rows])
      return `<div class="ground"></div><div class="beam"></div>
        <svg viewBox="0 0 700 ${H + 80}" stroke-linejoin="round" stroke="var(--ink)" stroke-width="6">
          <path d="M150 0V-400M550 0V-400" stroke-width="9"/>
          <path data-arrow d="M318 ${H - 10}h64v26h36l-68 66-68-66h36Z" fill="var(--mustard)"/>
          <path d="M6 14 694 6l4 ${H - 12}L2 ${H}Z" fill="var(--ink)" transform="translate(5 9)"/>
          <path d="M6 10 694 4l3 ${H - 8}L3 ${H}Z" fill="var(--mustard)"/>
          <path d="M52 54 648 50l2 ${H - 102}L50 ${H - 50}Z" fill="var(--navy)"/>
          ${bulbs.map(([x, y]) => `<circle class="bulb" cx="${x}" cy="${y}" r="11"/>`).join('')}
        </svg>
        <div class="words" style="--board:${H}">${words('<div class="percent" data-percent></div>')}</div>`
    },
    shutter: () => `<div class="floor"></div>
      <div class="door"><div class="words">${words()}</div><div class="rail"><div class="fill" data-fill></div></div></div>`,
  }

  const $ = (selector) => root.querySelector(selector)
  const setText = (selector, text) => {
    const node = $(selector)
    if (node && node.textContent !== text) node.textContent = text
  }

  const isWide = () => root.clientWidth > 640 || (hadSignIn && variant === 'sign')
  // A small phone has room for a slim marquee only, once the sign-in card hangs from it.
  const isShort = () => hadSignIn && variant === 'sign' && root.clientWidth <= 640 && root.clientHeight < 760
  const reshaped = () => String(isWide()) !== root.dataset.wide || String(isShort()) !== root.dataset.short

  // Where the hedgehog stands. The rest of the picture arranges itself around that.
  function place() {
    const [W, H] = [root.clientWidth, root.clientHeight]
    const last = byCard ? null : saved(SPOT_KEY)
    if (last) spot = { x: last.x * W, feet: last.feet * H, size: last.size * H, dir: last.dir }
    else {
      // On a phone the sign-in card needs the height, so the hedgehog is smaller and stands lower.
      const slim = byCard && W <= 640
      const size = slim
        ? clamp(76, H * 0.15, 150)
        : variant === 'street'
          ? clamp(84, H * 0.17, 150)
          : clamp(100, H * 0.2, 170)
      const feet = slim
        ? H * (variant === 'sign' ? 0.97 : 0.93)
        : { street: H * 0.78 + size * 0.62, sign: H * 0.93, shutter: H * 0.87 + size * 0.5 }[variant]
      let x = W * (variant === 'street' ? 0.878 : 0.5)
      // There is room to wait next to the sign-in card instead of under it.
      if (byCard && variant === 'sign' && W > 900 && H > 560) x += 165 + size
      else if (byCard && variant === 'sign' && W > 640 && H <= 560) x = W * 0.28
      spot = { x, feet, size, dir: 1 }
    }
    const { x, feet, size } = spot
    const vars = { x, feet, hog: size, ground: clamp(H * 0.08, H - feet + size * 0.6, H * 0.6), room: feet - size }
    for (const name in vars) root.style.setProperty(`--${name}`, `${vars[name]}px`)
    stand(spot)
    const arrow = $('[data-arrow]')
    if (arrow) {
      const board = $('.sign svg').getBoundingClientRect()
      const shift = ((x - board.left) / board.width) * 700 - 350
      arrow.setAttribute('transform', `translate(${clamp(-270, shift, 270)})`)
    }
  }

  const clamp = (min, value, max) => Math.max(min, Math.min(value, max))

  function stand({ x, feet, size, dir }) {
    const hog = $('.hog')
    hog.style.setProperty('--hog', `${size}px`)
    hog.style.translate = `${x - size / 2}px ${feet - size}px`
    hog.style.scale = `${dir} 1`
  }

  // Sprite sheets come from the server for the default hedgehog, from storage for a dressed one.
  function savedLook(name) {
    const looks = saved(OUTFIT_KEY)
    if (looks?.[name]) return looks[name]
    // No artwork for standing around yet: hold the first frame of the wave, it's the same pose.
    if (name === 'idle' && (looks || !idleReady)) return { ...(looks?.wave ?? DEFAULT_LOOKS.wave), still: true }
    return DEFAULT_LOOKS[name]
  }

  function dress(name, live) {
    if (act === name && !live) return
    act = name
    actedAt = performance.now()
    const hog = $('.hog')
    const { sheet, steps, ms, hat, hats, hatX, hatY, hatMove, hatTiming, still } = live ?? savedLook(name)
    actMs = parseFloat(ms) * (ms.endsWith('ms') ? 1 : 1000)
    hog.style.setProperty('--steps', steps)
    hog.style.backgroundImage = sheet
    hog.style.animation = still ? 'none' : `boot-sheet ${ms} steps(${steps}) infinite`
    const cap = hog.firstChild
    cap.style.backgroundImage = hats ?? 'none'
    cap.style.backgroundPosition = `calc(${hat ?? 0} * 100% / 16 + ${hatX ?? '0px'} + 1cqw) ${hatY ?? '0px'}`
    cap.style.animation =
      !still && hatMove && hatMove !== 'none' ? `${hatMove} ${ms} ${hatTiming || `steps(${steps})`} infinite` : 'none'
  }

  // Wave hello once, then just stand there and wave again now and then. Always finish the move.
  function behave(now) {
    if (variant === 'street' && now - movedAt < 400) return dress('walk')
    const elapsed = now - actedAt
    if (act === 'wave') elapsed >= actMs && dress('idle')
    else if (act === 'idle') elapsed >= Math.ceil(WAVE_EVERY_MS / actMs) * actMs && dress('wave')
    else dress(act || variant === 'street' ? 'idle' : 'wave')
  }

  const player = () => document.querySelector('.player[data-me="true"]')

  // Read an outfit off the real player, so player.css stays the only place that describes them.
  function outfit(live, name) {
    const probe = live.cloneNode(false)
    probe.removeAttribute('data-me')
    probe.removeAttribute('data-layout-id')
    probe.dataset.action = name
    probe.style.cssText = 'visibility:hidden;pointer-events:none'
    document.body.append(probe)
    const css = getComputedStyle(probe)
    const read = (prop) => css.getPropertyValue(prop).trim()
    const look = {
      sheet: css.backgroundImage,
      steps: Number(read('--anim-steps')),
      ms: css.animationDuration.split(',')[0],
      hat: Number(live.dataset.hat) || 0,
      hats: getComputedStyle(probe, '::after').backgroundImage,
      hatX: read('--hat-offset-x'),
      hatY: read('--hat-offset-y'),
      hatMove: read('--hat-animation'),
      hatTiming: read('--hat-timing'),
    }
    probe.remove()
    return look
  }

  const measure = (live) => {
    const box = live.getBoundingClientRect()
    return { x: box.left + box.width / 2, feet: box.bottom, size: box.width, dir: Number(live.dataset.direction) || 1 }
  }

  function rememberSpot() {
    // On the engine's canvas the hedgehog is as big as the zoom makes it.
    if (document.documentElement.hasAttribute('data-engine')) return
    const live = state === 'gone' && player()
    if (!live) return
    const { x, feet, size, dir } = measure(live)
    if (!size || x < 0 || x > innerWidth) return
    store.set(SPOT_KEY, JSON.stringify({ x: x / innerWidth, feet: feet / innerHeight, size: size / innerHeight, dir }))
  }

  // Keep the artwork itself, so next time the hedgehog is dressed before anything has downloaded.
  async function rememberOutfit() {
    const live = player()
    if (!live) return
    const looks = { walk: outfit(live, 'walk'), wave: outfit(live, 'wave'), idle: outfit(live, 'idle') }
    const inline = async (image) => {
      const blob = await (await fetch(image.slice(5, -2))).blob()
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(`url("${reader.result}")`)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
    }
    try {
      for (const look of Object.values(looks)) {
        look.sheet = await inline(look.sheet)
        look.hats = look.hat ? await inline(look.hats) : undefined
      }
      store.set(OUTFIT_KEY, JSON.stringify(looks))
    } catch {}
  }

  function render() {
    const wide = isWide()
    root.dataset.wide = wide
    root.dataset.short = isShort()
    root.innerHTML = `<div class="loader ${variant}">${markup[variant](wide, isShort())}</div><div class="hog"><i></i></div>`
    act = ''
    place()
    $('[data-retry]').onclick = () => location.reload()
    paint()
  }

  function fraction(step) {
    const { done = 0, total = 0, complete } = progress[step.id] ?? {}
    if (complete) return 1
    // First visit: the total is unknown, so close in on the end without claiming to reach it.
    if (step.id === 'files') return knownFiles ? Math.min(done / knownFiles, 1) : 1 - Math.exp(-done / 250)
    return total ? Math.min(done / total, 1) : 0
  }

  const target = () =>
    state === 'finishing'
      ? 1
      : Math.min(
          0.97,
          STEPS.reduce((sum, step) => sum + fraction(step) * step.share, 0),
        )

  function currentStep(now) {
    const othersStarted = STEPS.some((step) => step.id !== 'files' && progress[step.id])
    return STEPS.find((step) => {
      if (fraction(step) >= 1 || (signingIn && step.id === 'spot')) return false
      // Nothing new for a while and the app is already running: the files are in.
      return !(step.id === 'files' && othersStarted && now - lastFileAt > 1200)
    })
  }

  function describe(now) {
    if (state === 'failed') return ['Something got lost', 'The game could not finish loading. Check your connection.']
    const step = state === 'finishing' ? undefined : currentStep(now)
    if (!step) return signingIn ? ['Only you are missing', 'Everything else is here'] : ['Ready', 'Everything is here']
    const { done = 0, total = 0 } = progress[step.id] ?? {}
    let count = 'Checking where you left off'
    if (step.id === 'files') {
      count = knownFiles ? `${done} of ${knownFiles} files` : `${done} files`
      if (bytes > 1e5) count += `, ${(bytes / 1e6).toFixed(1)} MB`
    } else if (step.unit) count = total ? `${done} of ${total} ${step.unit}` : `Getting the ${step.unit}`
    if (now - lastProgressAt > STALL_MS) count += '. Slow connection, still going.'
    return [step.title, count]
  }

  function paint(now = performance.now()) {
    const [title, count] = describe(now)
    const failed = state === 'failed'
    setText('[data-title]', title)
    setText('[data-count]', count)
    $('[data-retry]').hidden = !failed
    root.classList.toggle('stopped', failed)
    // A progress bar hides its children from screen readers, and the button has to be reachable.
    root.setAttribute('role', failed ? 'alert' : 'progressbar')
    root.setAttribute('aria-valuenow', String(Math.round(shown * 100)))
    root.setAttribute('aria-valuetext', `${title}. ${count}`)
    if (variant === 'street') {
      const slide = `translateX(${-shown * STROLL * root.clientWidth}px)`
      for (const houses of root.querySelectorAll('.street svg')) houses.style.transform = slide
      $('[data-painted]').style.clipPath = `inset(0 ${shown >= 1 ? 0 : root.clientWidth - spot.x}px 0 0)`
    } else if (variant === 'sign') {
      const bulbs = root.querySelectorAll('.bulb')
      const lit = Math.round(shown * bulbs.length)
      bulbs.forEach((bulb, i) => bulb.classList.toggle('on', i < lit))
      setText('[data-percent]', `${Math.round(shown * 100)}%`)
      $('[data-percent]').hidden = failed
    } else $('[data-fill]').style.transform = `scaleX(${shown})`
  }

  function tick(now) {
    const before = shown
    const elapsed = Math.max(0, now - lastFrame)
    lastFrame = now
    // Never backwards, and never faster than a full run, however bursty the network is.
    const gap = Math.max(0, target() - shown)
    shown += Math.min(gap, elapsed / RUN_MS, Math.max(gap * (elapsed / 180), elapsed / 6000))
    if (state === 'finishing' && shown > 0.998) shown = 1
    if (shown - before > 0.0002) movedAt = now
    behave(now)
    paint(now)
    if (state === 'failed') return
    if (shown < 1) frame = requestAnimationFrame(tick)
    else timer = setTimeout(() => join(), HOLD_MS)
  }

  // The game is running underneath. Walk over to the real player if we aren't there already.
  function join(waited = 0) {
    const live = player()
    // On a busy device the player can mount a moment after the scene.
    if (!live && waited < PLAYER_WAIT_MS) {
      timer = setTimeout(() => join(waited + 50), 50)
      return
    }
    if (!live) return reveal()
    const to = measure(live)
    const far = Math.hypot(to.x - spot.x, to.feet - spot.feet)
    if (far < 2 && Math.abs(to.size - spot.size) < 2) return reveal(live)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stand(to)
      return reveal(live)
    }
    const ms = clamp(250, far * 1.6, 1100)
    dress('walk', outfit(live, 'walk'))
    const hog = $('.hog')
    hog.style.transition = `translate ${ms}ms linear, width ${ms}ms linear`
    stand({ ...to, dir: Math.abs(to.x - spot.x) < 4 ? to.dir : Math.sign(to.x - spot.x) })
    root.style.setProperty('--x', `${to.x}px`)
    root.style.setProperty('--feet', `${to.feet}px`)
    // The door rolls up during the walk, so the hedgehog never stands on a shut door.
    root.classList.toggle('opening', variant === 'shutter')
    timer = setTimeout(() => {
      root.classList.remove('opening')
      hog.style.transition = 'none'
      reveal(live)
    }, ms)
  }

  // Only the picture leaves. The hedgehog stays put, on top of the real one and in step with it.
  function reveal(live) {
    if (live) {
      dress('idle', outfit(live, 'idle'))
      for (const hedgehog of [live, $('.hog')])
        for (const animation of hedgehog.getAnimations({ subtree: true }))
          if (animation instanceof CSSAnimation) animation.currentTime = 0
    } else $('.hog').style.opacity = 0
    root.classList.add('done')
    state = 'revealing'
    const follow = () => {
      if (state !== 'revealing' || !live) return
      // They started playing already: hand over right now.
      if (live.dataset.action !== 'idle' || !live.isConnected) $('.hog').hidden = true
      else {
        stand(measure(live))
        frame = requestAnimationFrame(follow)
      }
    }
    follow()
    timer = setTimeout(leave, REVEAL_MS)
  }

  function leave() {
    state = 'gone'
    root.hidden = true
    root.innerHTML = ''
    root.classList.remove('done')
    rememberSpot()
    for (const resolve of waiting.splice(0)) resolve()
  }

  const covering = () => state === 'loading' || state === 'finishing' || state === 'failed'

  function show() {
    if (state === 'loading' || state === 'finishing') return
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    const asked = new URLSearchParams(location.search).get('loader')
    skipReveal = asked === 'off'
    variant = deal(asked)
    // Signing in has its own arrangement. Otherwise stand where the player last stood.
    byCard = location.pathname === '/login'
    shown = 0
    state = 'loading'
    lastFrame = lastProgressAt = movedAt = performance.now()
    root.hidden = false
    root.classList.remove('done', 'opening')
    render()
    frame = requestAnimationFrame(tick)
  }

  window.__boot = {
    show,
    covering,
    step(id, done, total) {
      progress[id] = { done, total, complete: total !== undefined && done >= total }
      lastProgressAt = performance.now()
    },
    // The app is running, so this is how many files a full load takes. Next time we can say "of".
    filesIn() {
      const done = progress.files?.done ?? 0
      if (done) store.set(FILES_KEY, String(done))
      progress.files = { done, complete: true }
    },
    // The sign-in card hangs somewhere in the picture. Loading carries on around it.
    signIn(open) {
      signingIn = open
      hadSignIn ||= open
      root.toggleAttribute('data-signin', open)
      lastProgressAt = performance.now()
      if (!open || !covering()) return
      byCard = true
      if (reshaped()) render()
      else place()
    },
    variant: () => variant,
    rememberOutfit,
    finish() {
      if (state !== 'loading') return
      state = 'finishing'
      if (!skipReveal) return
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      leave()
    },
    revealed: () => (state === 'gone' ? Promise.resolve() : new Promise((resolve) => waiting.push(resolve))),
    fail() {
      if (state !== 'loading') return
      state = 'failed'
      cancelAnimationFrame(frame)
      paint()
    },
  }

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.name.startsWith(location.origin)) continue
        if (!/^(script|link|css|other)$/.test(entry.initiatorType)) continue
        if (/\.(png|jpe?g|webp|gif|svg|avif|woff2?|mp3|wav|ogg)(\?|$)/.test(entry.name)) continue
        progress.files = { ...progress.files, done: (progress.files?.done ?? 0) + 1 }
        if (knownFiles && progress.files.done > knownFiles) knownFiles = progress.files.done
        bytes += entry.transferSize || 0
        lastFileAt = lastProgressAt = performance.now()
      }
    }).observe({ type: 'resource', buffered: true })
  } catch {}

  // A file of ours that never arrives leaves the app dead, so say so instead of waiting forever.
  window.addEventListener(
    'error',
    (event) => {
      if (event.target instanceof HTMLScriptElement && event.target.src.startsWith(location.origin))
        window.__boot.fail()
    },
    true,
  )
  // Don't let the hedgehog wander off behind the curtain. First listener on window, so it wins.
  window.addEventListener(
    'keydown',
    (event) => {
      if (covering() && !signingIn && !root.contains(event.target)) event.stopImmediatePropagation()
    },
    true,
  )
  window.addEventListener('resize', () => {
    if (!covering()) return
    if (reshaped()) render()
    else place()
  })
  window.addEventListener('pagehide', rememberSpot)
  document.addEventListener('visibilitychange', () => document.hidden && rememberSpot())

  // Too big to inline, and the game needs it anyway.
  if (!saved(OUTFIT_KEY)) {
    const idle = new Image()
    idle.onload = () => {
      idleReady = true
      if (covering() && act === 'idle') dress('idle', DEFAULT_LOOKS.idle)
    }
    idle.src = getComputedStyle(root).getPropertyValue('--idle').trim().slice(4, -1).replaceAll('"', '')
  }

  show()
})()
