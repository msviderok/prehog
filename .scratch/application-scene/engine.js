'use strict'
/* The site, the player, the markers and the talking. What is said and what happens is in story.js. */

const D = window.DATA
const H = 1080
/** The layout is written for a site this wide. Other widths spread the groups. */
const BASE = 2880
const FLOOR = { top: 626, bottom: 994 }
/** Half of what the player's feet cover, and half of what a marker reacts to. Both from the app. */
const FEET = { x: 38.4, y: 16.2 }
const TRIGGER = { x: 80, y: 16 }
const NEAR = 230
const CURTAIN = 10000
const WALK = 1000
const BACK_Z = -99000

const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
const clamp = (low, value, high) => Math.max(low, Math.min(value, Math.max(low, high)))
const h = (tag, name, ...children) => {
  const node = document.createElement(tag)
  if (name) node.className = name
  node.append(...children.filter((child) => child != null))
  return node
}
const html = (text) => {
  const template = document.createElement('template')
  template.innerHTML = text.trim()
  return template.content.firstElementChild
}
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${D.icons[name]}</svg>`

/* ---------- settings ---------- */
const KEY = 'site-mockup-3:'
const store = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(KEY + key))
    } catch {
      return null
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(KEY + key, JSON.stringify(value))
    } catch {}
  },
}
const params = new URLSearchParams(location.search)
/** Screenshots ask for exact states, and must not depend on what was tried before. */
const fresh = params.has('fresh')
const settings = {
  variant: 'build',
  width: BASE,
  marker: 0.8,
  names: 'job',
  device: 'desktop',
  less: false,
  ...(fresh ? {} : store.get('settings')),
}
for (const key of ['variant', 'names', 'device']) if (params.has(key)) settings[key] = params.get(key)
for (const key of ['width', 'marker']) if (params.has(key)) settings[key] = Number(params.get(key))
if (params.has('less')) settings.less = params.get('less') !== '0'
const saveSettings = () => fresh || store.set('settings', settings)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = () => settings.less || calm.matches

/* ---------- pieces ---------- */
const CUT = D.cuts
/** From the top of a piece to the ground it stands on, in px of its picture. Otherwise that is its lower edge. */
const FOOT = {
  waver: 249, plank_hog: 241, drill: 541, forklift: 831, barrier: 372, foreman: 530, barrow: 340, placard: 291,
  table: 222, pile: 378, back_hog: 247, crates3: 368, ladder: 330,
}
/** What nobody can walk through, in px of the piece: left, top, right, bottom. */
const SOLID = {
  waver: [50, 232, 210, 256], barrier: [0, 330, 839, 374], drill: [150, 470, 940, 552], forklift: [60, 780, 1450, 838],
  foreman: [10, 490, 850, 535], pile: [0, 330, 590, 385], placard: [10, 262, 180, 296], table: [60, 195, 160, 226],
  back_hog: [20, 218, 200, 250], barrow: [60, 300, 500, 346], tower: [4, 392, 216, 416], plank_hog: [30, 215, 220, 246],
  crates3: [0, 330, 372, 368], crate: [0, 160, 190, 189],
}
/** The part of a piece that talks, when it is not the whole glowing outline. In px of the picture. */
const TALKS = { forklift: [205, 212, 610, 720] }
const TOWER = { legs: 127, storey: 84, cap: 37, width: 221, full: 127 + 84 * 3 + 37 }

const sizeOf = (item) => {
  if (item.kind === 'sprite') return { w: 80, h: 80 }
  if (item.kind === 'tower') return { w: TOWER.width, h: TOWER.full }
  const [x0, y0, x1, y1] = CUT[item.cut].box
  return { w: x1 - x0, h: y1 - y0 }
}
const footOf = (item) => {
  if (item.kind === 'marker') return item.y
  const foot = item.kind === 'sprite' ? 74 : item.kind === 'tower' ? TOWER.full : (FOOT[item.cut] ?? sizeOf(item).h)
  return item.y + foot * item.s
}
/** The groups move apart on a wider site: the gate stays on the left, the office on the right. */
const spread = (item) => (settings.width - BASE) * (item.t ?? 0)
const xOf = (item) => item.x + spread(item)
const numbers = (path) => path.match(/-?[\d.]+/g).map(Number)
const bounds = (path) => {
  const all = numbers(path)
  const xs = all.filter((_, i) => i % 2 === 0)
  const ys = all.filter((_, i) => i % 2 === 1)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
for (const cut of Object.values(CUT)) cut.light = bounds(cut.outline)

/** A window onto an existing picture. */
function picture(name, scale) {
  const cut = CUT[name]
  const [x0, y0, x1, y1] = cut.box
  const node = h('i', 'pic')
  node.dataset.img = cut.image
  node.style.cssText = `width:${(x1 - x0) * scale}px;height:${(y1 - y0) * scale}px;background-size:${cut.size[0] * scale}px ${cut.size[1] * scale}px;background-position:${-x0 * scale}px ${-y0 * scale}px`
  if (cut.clip)
    node.style.clipPath = `polygon(${cut.clip.map(([x, y]) => `${(((x - x0) / (x1 - x0)) * 100).toFixed(2)}% ${(((y - y0) / (y1 - y0)) * 100).toFixed(2)}%`).join(',')})`
  return node
}

function glow(name, scale) {
  const { box, outline } = CUT[name]
  return html(
    `<svg class="asset-outline" viewBox="${box[0]} ${box[1]} ${box[2] - box[0]} ${box[3] - box[1]}" preserveAspectRatio="none" aria-hidden="true"><g class="outline-lines" style="--k:${1 / scale}"><path class="glow" d="${outline}"/><path class="line" d="${outline}"/></g></svg>`,
  )
}

const at = (node, x, y) => {
  node.style.left = `${x}px`
  node.style.top = `${y}px`
  return node
}

/** The scaffold in floors, as high as there are answers. */
function drawTower(item, body) {
  const { s } = item
  const levels = item.levels ?? FULL_TOWER
  // The light is behind all floors, so the seams between them don't show.
  const lights = h('div', 'lights')
  body.append(lights)
  let bottom = 0
  const floor = (cut, height, level, index) => {
    const node = h('div', 'level')
    node.style.cssText = `bottom:${bottom * s}px;width:${TOWER.width * s}px;height:${height * s}px`
    node.append(picture(cut, s))
    const edge = h('div', 'level', glow(cut, s))
    edge.style.cssText = node.style.cssText
    lights.append(edge)
    if (level) {
      const sign = h('span', 'sign', h('b', '', level.label))
      sign.dataset.img = CUT.pillar.image
      sign.style.cssText = `width:${186 * s}px;height:${34 * s}px;top:${((cut === 'legs' ? 84 : height) * 0.56 - 17 + 4) * s}px;font-size:${15.5 * s}px`
      node.append(sign)
      if (level.cone) {
        const cone = picture('cone', 0.36 * s)
        node.append(at(cone, 150 * s, -47 * s))
      }
    }
    if (index !== undefined) node.dataset.level = index
    body.append(node)
    bottom += height
    return node
  }
  floor('legs', TOWER.legs, item.base === null ? undefined : { label: 'My application' })
  levels.forEach((level, index) => floor('storey', TOWER.storey, level, index))
  floor('cap', TOWER.cap).dataset.level = 'cap'
}
/** The height somebody stands at on top of the tower, in scene px above its feet. */
const towerTop = (item) => (TOWER.legs + TOWER.storey * (item.levels ?? FULL_TOWER).length) * item.s

/** Every part has its own edge of light: the fork goes up and down, and it is not always loaded. */
function drawTruck(item, body) {
  const { s } = item
  const [, top] = CUT.forklift.box
  const part = (cut) => at(picture(cut, s), CUT[cut].box[0] * s, (CUT[cut].box[1] - top) * s)
  const edge = (cut) => {
    const [x0, y0, x1, y1] = CUT[cut].box
    const node = at(glow(cut, s), x0 * s, (y0 - top) * s)
    node.style.width = `${(x1 - x0) * s}px`
    node.style.height = `${(y1 - y0) * s}px`
    return node
  }
  const wheel = (x, y, clip) => {
    const node = h('div', 'wheel', picture('wheel', s))
    if (clip) node.style.clipPath = clip
    return at(node, (x - 98) * s, (y - 98.5 - top) * s)
  }
  const load = item.load === 'none' ? 'fork_bare' : 'truck_fork'
  const fork = h('div', 'fork', edge(load), part(load))
  fork.style.transform = `translateY(${-(item.lift ?? 0)}px)`
  // The body of the truck covers most of the rear wheel.
  body.append(edge('truck_body'), fork, part('truck_body'), at(picture('mast_cap', s), 874 * s, (78 - top) * s), wheel(872, 825), wheel(133, 815, 'polygon(0 0, 24.5% 0, 24.5% 57%, 42% 74%, 100% 74%, 100% 100%, 0 100%)'))
}

function drawSprite(item, body) {
  const sheet = D.sheets[item.sheet]
  const node = h('i', 'sheet')
  node.dataset.sheet = item.sheet
  node.style.cssText = `--size:${80 * item.s}px;--n:${sheet.n};--ms:${item.ms ?? 2400}ms`
  if (!item.playing) node.style.animation = 'none'
  body.append(node)
}

const lead = (group) => group.items.find((item) => item.lead) ?? group.items.find((item) => item.kind !== 'marker')

/* ---------- the site ---------- */
let items = []
const groups = new Map()
const world = $('#world')
let order = 0

function regroup() {
  const before = new Map(groups)
  groups.clear()
  for (const item of items) {
    if (!item.g) continue
    // A conversation holds on to its group, and ideas remember things on it. So it stays the same object.
    if (!groups.has(item.g)) groups.set(item.g, Object.assign(before.get(item.g) ?? { id: item.g }, { items: [], marker: undefined, spot: undefined }))
    const group = groups.get(item.g)
    group.items.push(item)
    if (item.spot) group.spot = item.spot
    if (item.kind === 'marker') group.marker = item
    if (item.role) group[item.role] = item
  }
}

function draw(item) {
  const { body } = item
  body.replaceChildren()
  const { w, h: height } = sizeOf(item)
  item.el.style.width = `${w * item.s}px`
  item.el.style.height = `${height * item.s}px`
  body.style.scale = item.flip ? '-1 1' : ''
  if (item.kind === 'tower') drawTower(item, body)
  else if (item.kind === 'sprite') drawSprite(item, body)
  else {
    if (item.cut === 'forklift') drawTruck(item, body)
    else body.append(glow(item.cut, item.s), picture(item.cut, item.s))
  }
  if (item.words) {
    const board = h('div', 'street-lettering placard', h('span', '', ...item.words.map((line) => h('b', '', line))))
    if (item.flip) board.style.scale = '-1 1'
    body.append(board)
  }
}

function place(item) {
  if (item.kind === 'marker') {
    item.el.style.setProperty('--node-tx', xOf(item) - 92)
    item.el.style.setProperty('--node-ty', item.y - 29)
    item.el.style.setProperty('--depth-z', `${item.y.toFixed(1)}px`)
    return
  }
  item.el.style.transform = `translate(${xOf(item)}px, ${item.y}px)`
  const z = item.plane === 'back' ? BACK_Z + item.order + (item.lit ? -BACK_Z - 100000 + CURTAIN + 1 : 0) : footOf(item) + (item.dz ?? 0)
  item.el.style.translate = `0 0 ${z.toFixed(1)}px`
}

function mount(item) {
  item.order = order++
  if (item.kind === 'marker') item.el = markerNode(item)
  else {
    item.s ??= 1
    item.body = h('div', 'body')
    item.el = h('div', 'asset', item.body)
    item.el.dataset.layoutPlane = item.plane === 'back' ? 'backdrop' : 'floor'
    if (item.life && !reduced()) item.body.dataset.life = item.life
    draw(item)
  }
  item.el.dataset.item = item.id
  if (item.hidden) item.el.hidden = true
  place(item)
  world.append(item.el)
}

let serial = 0
const newId = (prefix) => `${prefix}-${++serial}`
/** Something the story puts on the site. It is gone when the story starts over. */
function put(item) {
  const full = { id: newId('temp'), kind: 'cut', s: 1, plane: 'floor', temp: true, ...item }
  items.push(full)
  mount(full)
  walls = undefined
  regroup()
  return full
}
function take(item) {
  item.el.remove()
  items = items.filter((other) => other !== item)
  walls = undefined
  regroup()
}

/** Sky, town, the scaffold in the distance, pillars and beams. As long as the site is. */
function backdrop() {
  const W = settings.width
  const back = h('div', 'backdrop')
  const add = (name, css, image) => {
    const node = h('i', name)
    node.style.cssText = css
    if (image) node.dataset.img = image
    back.append(node)
  }
  add('ground', `width:${W}px`, 'application/BG.png')
  add('town', `width:${W}px`, 'application/bg_town.png')
  // Their feet used to end in the air, 35px above the ground.
  for (let x = -77; x < W; x += 268.8) add('far-scaffold', `left:${x}px`, 'application/c_asset_wide.png')
  const pillars = Math.round((W - 40) / 288)
  for (let i = 0; i <= pillars; i++) add('pillar', `left:${32 + (i * (W - 64)) / pillars - 32}px`, 'application/pilar.png')
  add('beam', `top:11px;left:-96px;width:${W + 192}px`, 'application/pilar.png')
  add('beam', `top:-22px;left:-192px;width:${W + 384}px`, 'application/pilar.png')
  return back
}

function buildWorld() {
  world.replaceChildren()
  order = 0
  world.style.width = `${settings.width}px`
  world.style.setProperty('--marker-size', settings.marker)
  world.append(backdrop())
  const curtain = h('div', 'limelight')
  curtain.style.setProperty('--z', `${-100000 + CURTAIN}px`)
  world.append(curtain)
  items.forEach(mount)
  world.append(me.el)
  groups.clear()
  regroup()
  walls = undefined
}

/* ---------- markers: the app's own markup and styles, see InteractiveNode.marker.tsx ---------- */
function star4Path(cx, cy, r) {
  const k = r * 0.19
  return `M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`
}
const ORB = (n, size, r, fill, width) =>
  `<div class="marker-orb marker-orb-${n}"><div class="marker-orb-vis"><div class="marker-orb-x"><div class="marker-orb-y"><svg width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" stroke="var(--marker-ink)" stroke-linejoin="round"><path d="${star4Path(0, 0, r)}" fill="var(${fill})" stroke-width="${width}"/></svg></div></div></div></div>`
const MARKER = `<div class="marker" data-collided="0" data-near="0" data-locked="0" data-offscreen="0"><div class="marker-stage" aria-hidden="true">
  <div class="marker-floor">
    <div class="marker-spotlight"><div class="marker-spotlight-core"></div><div class="marker-spotlight-edge"></div><div class="marker-spotlight-ray-a"></div><div class="marker-spotlight-ray-b"></div></div>
    <div class="marker-pool"></div>
    <svg class="marker-rim" viewBox="0 0 184 58" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <ellipse class="marker-rim-inner" cx="92" cy="29" rx="72" ry="18.5" fill="var(--ph-mustard-yellow)"/>
      <g class="marker-rim-ring">
        <path d="M16 30C15 16 49 8 93 9c44 1 75 9 74 20-1 12-34 21-77 20-42-1-73-9-74-19Z" stroke="var(--notebook-bg)" stroke-width="6.5" opacity=".9"/>
        <path d="M19 29C18 17 51 10 92 11c42 1 73 8 72 18-1 11-33 19-74 18-40-1-70-8-71-18Z" stroke="var(--ph-mustard-yellow)" stroke-width="4.2"/>
        <path d="M14 31C13 15 48 6 94 7c46 1 77 10 76 22-1 13-35 22-79 21-43-1-76-9-77-19Z" stroke="var(--marker-ink)" stroke-width="2.7" stroke-dasharray="22 8 10 6 30 8"/>
      </g>
    </svg>
    <div class="marker-void"></div>
    <svg class="marker-starburst" viewBox="0 0 260 100" stroke="var(--marker-ink)" stroke-linejoin="round" stroke-linecap="round">
      <path d="${star4Path(32, 46, 9)}" fill="var(--ph-mustard-yellow)" stroke-width="2.4"/><path d="${star4Path(228, 46, 9)}" fill="var(--ph-mustard-yellow)" stroke-width="2.4"/>
      <path d="${star4Path(74, 18, 6.5)}" fill="var(--notebook-bg)" stroke-width="2"/><path d="${star4Path(186, 18, 6.5)}" fill="var(--primary)" stroke-width="2"/>
      <path d="${star4Path(82, 82, 6)}" fill="var(--notebook-bg)" stroke-width="2"/><path d="${star4Path(178, 82, 6)}" fill="var(--ph-mustard-yellow)" stroke-width="2"/>
      <g stroke-width="3.2"><path d="M18 52l-10 2M242 52l10 2M52 24l-8-6M208 24l8-6M52 76l-8 6M208 76l8 6"/></g>
    </svg>
  </div>
  <div class="marker-motes"><svg viewBox="0 0 180 180" stroke="var(--marker-ink)" stroke-linejoin="round">
    <path class="marker-mote marker-mote-1" d="${star4Path(88, 122, 16)}" fill="var(--ph-mustard-yellow)" stroke-width="3"/>
    <path class="marker-mote marker-mote-2" d="${star4Path(56, 134, 10.5)}" fill="var(--notebook-bg)" stroke-width="2.4"/>
    <path class="marker-mote marker-mote-3" d="${star4Path(122, 132, 9.5)}" fill="var(--primary)" stroke-width="2.3"/>
    <circle class="marker-mote marker-mote-4" cx="72" cy="144" r="4.5" fill="var(--notebook-bg)" stroke-width="2"/>
    <circle class="marker-mote marker-mote-5" cx="108" cy="142" r="4" fill="var(--ph-mustard-yellow)" stroke-width="2"/>
  </svg></div>
  ${ORB(1, 36, 14, '--ph-mustard-yellow', 2.8)}${ORB(2, 28, 10.5, '--notebook-bg', 2.4)}${ORB(3, 24, 8.5, '--primary', 2.2)}
</div></div>`

function markerNode(item) {
  const node = html(MARKER)
  // Browsers without typed attr() need these in the style.
  for (const [key, value] of Object.entries({ '--delay': (item.order * 7) % 10, '--collided': 0, '--node-width': 184, '--node-height': 58 }))
    node.style.setProperty(key, value)
  item.orbs = $$('.marker-orb', node)
  return node
}

/* ---------- the player ---------- */
const PLAYER = 300
/** Where the feet are in the 300px box: the last row of the hog in its picture. */
const SOLE = 277.5
const me = {
  x: 300, y: 800, dir: 1, moving: false, running: false, up: 0, action: 'idle', hat: 0, carry: null, locked: false, still: false, riding: false, goal: null, z: null,
  el: html(`<div class="me"><div class="shadow"></div><div class="tilt"><i class="sheet" data-sheet="idle"></i><i class="hat"></i></div><div class="carry"></div></div>`),
}
const MOVES = {
  idle: { ms: 7000 }, walk: { ms: 900 }, jump: { ms: 700, once: true }, wave: { ms: 2200, once: true }, magnify: { ms: 2600, once: true },
  fall: { ms: 1500, once: true, stay: true }, cheer: { ms: 1300, once: true },
}
let moveTimer
function move(action, speed = 1) {
  const step = MOVES[action]
  if (me.action === action && me.speed === speed && !step.once) return
  me.action = action
  me.speed = speed
  const sprite = $('.sheet', me.el)
  sprite.dataset.sheet = action
  me.el.dataset.action = action
  sprite.style.cssText = `--size:${PLAYER}px;--n:${D.sheets[action].n};--ms:${step.ms / speed}ms;${step.once ? 'animation-iteration-count:1;animation-fill-mode:forwards;' : ''}`
  sprite.style.animationName = 'none'
  void sprite.offsetWidth
  sprite.style.animationName = ''
  clearTimeout(moveTimer)
  if (step.once && !step.stay) moveTimer = setTimeout(() => move('idle'), step.ms / speed)
}
function wear(hat) {
  me.hat = hat
  $('.hat', me.el).style.setProperty('--hat', hat)
}
function carry(label) {
  me.carry = label ?? null
  const box = $('.carry', me.el)
  box.replaceChildren()
  if (label != null) box.append(picture('crate', 0.62), h('b', '', label))
}
function jump() {
  if (me.locked || me.still || me.hopping || arranging()) return
  me.hopping = true
  move('jump')
  const start = performance.now()
  const step = (now) => {
    const t = Math.min(1, (now - start) / 620)
    me.hop = reduced() ? 0 : Math.sin(Math.PI * clamp(0, (t - 0.22) / 0.62, 1)) * 62
    if (t < 1) requestAnimationFrame(step)
    else me.hopping = false
  }
  requestAnimationFrame(step)
}

const held = new Set()
const stick = { x: 0, y: 0 }
const WAYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }

let walls
const solids = () =>
  (walls ??= items.flatMap((item) => {
    const box = item.plane === 'back' || item.hidden || item.loose ? undefined : SOLID[item.kind === 'tower' ? 'tower' : item.cut]
    if (!box) return []
    const { w } = sizeOf(item)
    const [left, right] = item.flip ? [w - box[2], w - box[0]] : [box[0], box[2]]
    const x = xOf(item)
    return [{ x1: x + left * item.s, x2: x + right * item.s, y1: item.y + box[1] * item.s, y2: item.y + box[3] * item.s }]
  }))
const hits = (x, y) => solids().some((box) => x + FEET.x > box.x1 && x - FEET.x < box.x2 && y + FEET.y > box.y1 && y - FEET.y < box.y2)

function stroll(dt) {
  let dx = stick.x
  let dy = stick.y
  for (const code of held) {
    dx += WAYS[code][0]
    dy += WAYS[code][1]
  }
  dx = clamp(-1, dx, 1)
  dy = clamp(-1, dy, 1)
  if (dx || dy) me.goal = null
  const running = keys.shift && !me.goal
  const speed = WALK * (frame.frame === 'deck' ? 0.65 : 1) * (running ? 2 : 1)
  if (me.goal && !me.still) {
    const gx = me.goal.x - me.x
    const gy = me.goal.y - me.y
    const far = Math.hypot(gx, gy)
    if (far < 6) {
      me.goal = null
    } else {
      dx = gx / far
      dy = gy / far / 0.75
      const reach = far / ((WALK * dt) / 1000)
      if (reach < 1) {
        dx *= reach
        dy *= reach
      }
    }
  }
  if ((me.locked && !me.goal) || me.still) dx = dy = 0
  const x = clamp(FEET.x, me.x + (dx * speed * dt) / 1000, settings.width - FEET.x)
  const y = clamp(FLOOR.top, me.y + (dy * speed * 0.75 * dt) / 1000, FLOOR.bottom)
  const stuck = hits(me.x, me.y)
  const before = me.x + me.y
  if (stuck || !hits(x, me.y)) me.x = x
  if (stuck || !hits(me.x, y)) me.y = y
  if (me.goal && Math.abs(me.x + me.y - before) < 0.4) {
    me.blocked = (me.blocked ?? 0) + 1
    // Around whatever is in the way: along its front.
    if (me.blocked < 60) me.y = clamp(FLOOR.top, me.y + 0.5 * dt, FLOOR.bottom)
    if (me.blocked > 90) me.goal = null
  } else me.blocked = 0
  if (dx) me.dir = Math.sign(dx)
  const moving = !!(dx || dy)
  if (!me.still && !me.hopping && !me.acting && (!me.locked || moving)) {
    if (moving) move('walk', running ? 2.5 : 1)
    else if (me.action === 'walk') move('idle')
  } else if (moving && me.acting) me.acting = false
  me.moving = moving
  me.running = running && moving
}

function drawMe() {
  const lift = me.up + (me.hop ?? 0)
  me.el.style.transform = `translate3d(${me.x - PLAYER / 2}px, ${me.y - SOLE}px, ${me.z ?? me.y}px)`
  $('.tilt', me.el).style.transform = `translateY(${-lift}px) skewX(${me.running && !reduced() ? -10 * me.dir : 0}deg) scaleX(${me.dir})`
  $('.carry', me.el).style.transform = `translateY(${-lift}px)`
  const shadow = $('.shadow', me.el)
  shadow.style.opacity = me.up ? 0 : 0.235 * (1 - (me.hop ?? 0) / 110)
}

/* ---------- camera ---------- */
let frame
let zoom = 1
const camera = { x: 0, pan: null, tween: null }
const viewWidth = () => frame.stage.width / frame.scale
const limit = (x) => {
  const most = settings.width - viewWidth()
  return most <= 0 ? most / 2 : clamp(0, x, most)
}
/** Looks at something else for a while. Without `x` it goes back to the player. */
function look(x, ms = 700) {
  camera.tween = { from: camera.x, x, start: performance.now(), ms: reduced() ? 1 : ms }
}
function film(now) {
  if (camera.pan !== null) camera.x = limit(camera.pan)
  else if (camera.tween) {
    const { from, x, start, ms } = camera.tween
    const t = clamp(0, (now - start) / ms, 1)
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
    const to = limit((x ?? me.x) - viewWidth() / 2)
    camera.x = from + (to - from) * eased
    if (t === 1 && x === undefined) camera.tween = null
  } else camera.x = limit(me.x - viewWidth() / 2)
  $('#camera').style.transform = `translate(${-camera.x * frame.scale}px, ${frame.sky}px) scale(${frame.scale})`
}

/* ---------- who you are standing at ---------- */
let active = null
const inside = (marker) => Math.abs(me.x - xOf(marker)) < FEET.x + TRIGGER.x && Math.abs(me.y - marker.y) < FEET.y + TRIGGER.y

function sense() {
  let nearest = null
  let best = Infinity
  for (const group of groups.values()) {
    const { marker } = group
    if (!marker || marker.hidden) continue
    const on = !arranging() && !me.up && inside(marker)
    const distance = Math.abs(me.x - xOf(marker))
    if (on && distance < best) [nearest, best] = [group, distance]
    const { dataset } = marker.el
    const collided = on ? '1' : '0'
    if (dataset.collided !== collided) {
      dataset.collided = collided
      marker.el.style.setProperty('--collided', collided)
    }
    const near = !on && !arranging() && distance < NEAR ? '1' : '0'
    if (dataset.near !== near) dataset.near = near
    if (on) {
      const shift = `${((me.x - xOf(marker)) / settings.marker).toFixed(1)}px ${((me.y - marker.y) / settings.marker).toFixed(1)}px 0px`
      for (const orb of marker.orbs) orb.style.translate = shift
    }
    const locked = me.locked || me.still ? '1' : '0'
    if (dataset.locked !== locked) dataset.locked = locked
  }
  if (me.locked || me.still) return
  if (nearest !== active) {
    active = nearest
    if (active) talk.open(active)
    else talk.close()
  }
}

const edges = (item, shine) => $$('.outline-lines', item.el).forEach((lines) => lines.toggleAttribute('data-on', shine))
/** The site goes dark, except for what this is about. */
function light(on, lit = []) {
  world.toggleAttribute('data-limelight', on)
  for (const item of items) {
    if (item.kind === 'marker') continue
    const shine = on && lit.includes(item)
    if (item.lit === shine) continue
    item.lit = shine
    item.el.toggleAttribute('data-lit', shine)
    edges(item, shine)
    place(item)
  }
}

/* ---------- talking: the app's bubble, name and keycaps ---------- */
const heard = new Set()
const talk = {
  box: $('#talk'),
  group: null,
  node: null,

  open(group) {
    this.show(group, root(group))
  },
  /** `null` says nothing until the player comes back. */
  show(group, node) {
    if (!node) return this.close()
    const same = this.node && this.shell && this.group === group && this.node.who === node.who && !node.hint && !this.node.hint && !!node.head === !!this.node.head
    this.stopTyping?.()
    this.group = group
    this.node = node
    const lit = node.lit ?? [node.speaker ?? lead(group)]
    light(true, lit.filter(Boolean))
    if (!same) {
      this.box.replaceChildren()
      this.shell = h('div', 'lit')
      this.box.append(this.shell)
      if (node.hint) {
        this.speech = this.who = null
        this.shell.append(this.button(node.hint, 0, 'hint'))
        this.ready = true
        return
      }
      this.speech = h('div', 'speech', h('div', `balloon${node.head ? '' : ' talk'}`))
      this.shell.append(this.speech)
      this.who = node.who ? h('div', 'who', h('span', '', nameOf(node.who))) : null
      if (this.who) this.shell.append(this.who)
    }
    this.fill(same)
    this.place()
  },
  fill(same) {
    const { node } = this
    const balloon = this.speech.firstElementChild
    balloon.classList.remove('ready')
    balloon.replaceChildren()
    if (node.head) balloon.append(h('h3', '', node.head))
    const line = h('p')
    line.setAttribute('aria-label', node.text)
    balloon.append(line)
    if (node.proof) balloon.append(h('span', 'proof', node.proof))
    const choices = node.choices?.filter(Boolean) ?? []
    if (choices.length) balloon.append(h('div', 'choices', ...choices.map((choice, index) => this.button(choice, index))))
    this.ready = false
    const finish = () => {
      this.ready = true
      balloon.classList.add('ready')
      node.onReady?.()
    }
    const known = heard.has(node.text)
    heard.add(node.text)
    if (node.head || known || reduced()) {
      line.textContent = node.text
      this.skip = null
      const timer = setTimeout(finish, reduced() || node.head ? 0 : 310)
      this.stopTyping = () => clearTimeout(timer)
      return
    }
    const letters = [...node.text].map((letter) => h('span', 'ch', letter))
    line.append(...letters)
    let index = 0
    let typing
    let done
    const start = setTimeout(
      () => {
        typing = setInterval(() => {
          letters[index++]?.classList.add('v')
          if (index >= letters.length) this.skip?.()
        }, 25)
      },
      same ? 60 : 350,
    )
    this.skip = () => {
      clearTimeout(start)
      clearInterval(typing)
      letters.forEach((letter) => letter.classList.add('v'))
      this.skip = null
      done = setTimeout(finish, 120)
    }
    this.stopTyping = () => {
      clearTimeout(start)
      clearInterval(typing)
      clearTimeout(done)
      this.skip = null
    }
  },
  button(choice, index, kind = 'choice') {
    const [key, label, run] = choice
    const node = h('button', key === 'Esc' ? 'choice mute' : kind, h('span', '', key))
    node.type = 'button'
    node.dataset.key = key
    node.style.setProperty('--d', `${index * 70}ms`)
    if (kind === 'choice') node.append(html('<span class="arrow" aria-hidden="true">▸</span>'))
    node.append(h('span', 'lbl', label))
    node.addEventListener('click', () => {
      node.blur()
      this.choose(run)
    })
    return node
  },
  choose(run) {
    if (!this.ready || me.locked) return
    const { group } = this
    const next = run?.()
    if (next instanceof Promise || me.locked || this.group !== group) return
    if (next === null) return this.close()
    this.show(group, next ?? root(group))
  },
  /** Other names, same conversation. */
  rename() {
    if (this.who && this.node) this.who.firstElementChild.textContent = nameOf(this.node.who)
  },
  /** Fades like in the app. The marker stays lit as long as somebody stands on it. */
  close() {
    this.stopTyping?.()
    this.node = null
    this.ready = false
    light(false)
    const { shell } = this
    if (!shell) return
    this.shell = null
    shell.classList.remove('lit')
    shell.inert = true
    setTimeout(() => shell.remove(), reduced() ? 0 : 160)
  },
  place() {
    const { node, shell } = this
    if (!node || !shell || node.hint) return
    const { scale, sky, stage } = frame
    const speaker = node.speaker ?? lead(this.group)
    const box = whereIs(speaker)
    const onStreet = { x: (box.x - camera.x) * scale, y: sky + box.y * scale, width: box.width * scale, height: box.height * scale }
    const head = (box.headX - camera.x) * scale
    const street = { width: stage.width, height: stage.height - (frame.frame === 'deck' ? 0 : 40) }
    const size = { width: this.speech.offsetWidth, height: this.speech.offsetHeight }
    const player = (me.x - camera.x) * scale
    const spot = placeSpeech({ ...onStreet, headX: head }, player, size, street, this.who ? { above: true, gap: 40 } : undefined)
    this.speech.dataset.side = spot.side
    this.speech.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`
    this.speech.style.setProperty('--tail', `${Math.round(spot.tail)}px`)
    if (!this.who) return
    const width = this.who.firstElementChild.offsetWidth
    const x = within(EDGE + width / 2, head, stage.width - EDGE - width / 2)
    const most = width / 2 - 20
    this.who.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(40, onStreet.y - 8))}px)`
    this.who.style.setProperty('--tail', `${Math.round(clamp(-most, head - x, most))}px`)
  },
}

/** For words that belong to the player, wherever they are. */
const MYSELF = { kind: 'me' }
/** Whoever talks, in scene px. */
function whereIs(item) {
  if (item.kind === 'me') return { x: me.x - 80, y: me.y - me.up - 200, width: 160, height: 200, headX: me.x }
  if (item.kind === 'sprite') return { x: xOf(item) + 13 * item.s, y: item.y + 18 * item.s, width: 51 * item.s, height: 56 * item.s, headX: xOf(item) + (item.flip ? 31 : 49) * item.s }
  if (item.kind === 'tower') return { x: xOf(item), y: footOf(item) - towerTop(item), width: TOWER.width * item.s, height: towerTop(item), headX: xOf(item) + (TOWER.width / 2) * item.s }
  const cut = CUT[item.cut]
  const [x0, y0, x1] = cut.box
  const part = TALKS[item.cut]
  const body = part ? { x: part[0], y: part[1], w: part[2] - part[0], h: part[3] - part[1] } : cut.light
  const mirror = (x) => (item.flip ? x0 + x1 - x : x)
  const left = item.flip ? mirror(body.x + body.w) : body.x
  return {
    x: xOf(item) + (left - x0) * item.s,
    y: item.y + (body.y - y0) * item.s,
    width: body.w * item.s,
    height: body.h * item.s,
    headX: xOf(item) + (mirror(cut.head ?? body.x + body.w / 2) - x0) * item.s,
  }
}

/* ---------- what the story can do ---------- */
let timers = new Set()
/** A wait that dies with the story it belongs to: after a restart nobody goes on. */
const wait = (ms) => new Promise((resolve) => timers.add(setTimeout(resolve, reduced() ? Math.min(ms, 120) : ms)))
/** For reading, which takes as long as it takes. */
const linger = (ms) => new Promise((resolve) => timers.add(setTimeout(resolve, ms)))
function forget() {
  timers.forEach(clearTimeout)
  timers = new Set()
}
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)'

function hop(item, height = 34, delay = 0) {
  if (reduced() || !item?.body) return
  item.body.animate(
    [
      { transform: 'none', easing: 'ease-out' },
      { transform: 'scale(1.05, 0.93)', offset: 0.18, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
      { transform: `translateY(${-height}px) scale(0.98, 1.03)`, offset: 0.52, easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)' },
      { transform: 'scale(1.05, 0.93)', offset: 0.84, easing: 'ease-out' },
      { transform: 'none' },
    ],
    { duration: 520, delay },
  )
}
function fall(node, height = 800, delay = 0) {
  if (reduced()) return Promise.resolve()
  return node
    .animate(
      [
        { transform: `translateY(${-height}px)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: 'none', offset: 0.5, easing: 'ease-out' },
        { transform: `translateY(-26px)`, offset: 0.68, easing: 'ease-in' },
        { transform: 'none', offset: 0.84, easing: 'ease-out' },
        { transform: 'translateY(-6px)', offset: 0.92, easing: 'ease-in' },
        { transform: 'none' },
      ],
      { duration: 760, delay, fill: 'backwards' },
    )
    .finished.catch(() => {})
}
function shake(ms = 260, size = 7) {
  if (reduced()) return
  const frames = Array.from({ length: Math.round(ms / 45) }, (_, i) => ({ transform: `translate(${(i % 2 ? 1 : -1) * size * (1 - (i * 45) / ms / 1.3)}px, ${(i % 3) - 1}px)` }))
  $('#shaker').animate([...frames, { transform: 'none' }], { duration: ms })
}
/** Everybody on the site, the closest first. */
function wave(from = me.x, height = 34) {
  for (const item of items) if (HOGS.has(item.cut) || item.kind === 'sprite') hop(item, height, Math.abs(xOf(item) - from) * 0.35)
}
const HOGS = new Set(['waver', 'plank_hog', 'drill', 'foreman', 'back_hog', 'placard', 'forklift'])

function dropCones(group, places = [[-92, 6], [96, 2]]) {
  const { marker } = group
  return places.map(([dx, dy], index) => {
    const s = 0.62
    const cone = put({ cut: 'cone', s, x: xOf(marker) + dx - 66 * s, y: marker.y + dy - 142 * s, loose: true, g: group.id })
    fall(cone.body, 700, index * 110)
    return cone
  })
}

/** Walks, however long it takes. */
async function walkTo(x, y) {
  me.goal = { x, y: clamp(FLOOR.top, y, FLOOR.bottom) }
  while (me.goal) await linger(40)
}
/** Moves something from here to there, `step` gets 0 to 1. */
function glide(ms, step, ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)) {
  return new Promise((resolve) => {
    const start = performance.now()
    const story = run
    const tick = (now) => {
      if (story !== run) return
      const t = reduced() ? 1 : clamp(0, (now - start) / ms, 1)
      step(ease(t))
      if (t < 1) requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
  })
}
/** Nobody can walk or talk while this goes on. */
async function scene(play) {
  const story = run
  me.locked = true
  me.goal = null
  talk.close()
  await play()
  if (story !== run) return
  me.locked = false
  active = null
}

/* ---------- every frame ---------- */
let last = performance.now()
function tick(now) {
  const dt = Math.min(50, now - last)
  last = now
  if (frame) {
    if (!arranging()) {
      stroll(dt)
      roll(dt)
    }
    film(now)
    sense()
    drawMe()
    talk.place()
    drawMap()
    onTick?.()
  }
  requestAnimationFrame(tick)
}
let onTick

/** Cones fall over and wheels roll when somebody walks into them. */
function roll(dt) {
  for (const item of items) {
    if (!item.kick && !item.rolls) continue
    const { w } = sizeOf(item)
    const middle = xOf(item) + (w * item.s) / 2
    const foot = footOf(item)
    const touch = Math.abs(me.x - middle) < FEET.x + w * item.s * 0.34 && Math.abs(me.y - foot) < 30 && !me.up
    if (item.kick && touch && me.moving && !item.down) kick(item)
    if (!item.rolls) continue
    if (touch && me.moving) item.v = me.dir * (me.running ? 1.7 : 1.05)
    if (!item.v) continue
    item.x += item.v * dt
    item.turn = (item.turn ?? 0) + ((item.v * dt) / ((w * item.s) / 2)) * 57.3
    if (xOf(item) < 0 || xOf(item) + w * item.s > settings.width) {
      item.v *= -0.7
      item.x = clamp(-spread(item), item.x, settings.width - w * item.s - spread(item))
    }
    item.v *= 0.985 ** (dt / 16)
    if (Math.abs(item.v) < 0.02) item.v = 0
    item.body.style.rotate = `${item.turn}deg`
    place(item)
  }
}
function kick(item) {
  item.down = true
  const way = me.dir
  const far = me.running ? 210 : 120
  item.body.style.transformOrigin = '50% 90%'
  const flight = item.body.animate(
    [
      { transform: 'none', easing: 'ease-out' },
      { transform: `translate(${way * far * 0.6}px, -70px) rotate(${way * 200}deg)`, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(${way * far}px, 6px) rotate(${way * 450}deg)`, offset: 0.85, easing: 'ease-out' },
      { transform: `translate(${way * (far + 16)}px, 8px) rotate(${way * 450}deg)` },
    ],
    { duration: reduced() ? 1 : 620, fill: 'forwards' },
  )
  // Somebody always puts them back up.
  timers.add(
    setTimeout(() => {
      flight.cancel()
      item.x += way * (far + 16)
      item.x = clamp(20, xOf(item), settings.width - 120) - spread(item)
      place(item)
      hop(item, 26)
      item.down = false
    }, 3200),
  )
}

/* ---------- keys ---------- */
const keys = { shift: false }
const typingIn = (target) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
const KEY_OF = { KeyE: 'E', KeyQ: 'Q', Escape: 'Esc', Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Numpad1: '1', Numpad2: '2', Numpad3: '3', Numpad4: '4' }
let eaten
addEventListener('keydown', (event) => {
  keys.shift = event.shiftKey
  if (typingIn(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
  if (sheet.open) {
    if (event.code === 'Escape') sheet.hide()
    return
  }
  if (onArrangeKey(event)) return
  if (WAYS[event.code]) {
    held.add(event.code)
    event.preventDefault()
    return
  }
  // Buttons of the bar keep their own keys.
  if (event.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(event.code)) return
  if (talk.skip && ['Space', 'Enter', 'KeyE'].includes(event.code)) {
    event.preventDefault()
    if (!event.repeat) {
      eaten = event.code
      talk.skip()
    }
    return
  }
  if (event.code === eaten) return
  if (event.code === 'Space') {
    event.preventDefault()
    if (!event.repeat) jump()
    return
  }
  const key = KEY_OF[event.code]
  if (key && !event.repeat) pressable(key)?.setAttribute('data-pressed', 'true')
})
addEventListener('keyup', (event) => {
  keys.shift = event.shiftKey
  held.delete(event.code)
  if (event.code === eaten) {
    eaten = undefined
    return
  }
  const key = KEY_OF[event.code]
  const button = key && !typingIn(event.target) && pressable(key)
  if (!button || button.dataset.pressed !== 'true') return
  button.removeAttribute('data-pressed')
  button.click()
})
addEventListener('blur', () => held.clear())
const pressable = (key) => (sheet.open || arranging() ? null : talk.shell && $(`button[data-key="${key}"]`, talk.shell))

/* ---------- pointing ---------- */
const street = $('#street')
function scenePoint(event) {
  const box = street.getBoundingClientRect()
  const k = (box.width / frame.stage.width) * frame.scale
  return { x: (event.clientX - box.left) / k + camera.x, y: (event.clientY - box.top - frame.sky * zoom) / k }
}
/** Only what is painted counts, not the empty corners of a picture. */
function painted(item, point) {
  const { w, h: height } = sizeOf(item)
  let x = (point.x - xOf(item)) / item.s
  const y = (point.y - item.y) / item.s
  if (x < 0 || y < 0 || x > w || y > height || item.hidden) return false
  if (item.kind === 'tower') return y > TOWER.full - towerTop(item) / item.s - 20
  if (item.flip) x = w - x
  if (item.kind === 'sprite') return x > 12 && x < 66 && y > 17
  const cut = CUT[item.cut]
  const mask = masks[cut.image]
  if (cut.clip && !inPolygon(cut.clip, x + cut.box[0], y + cut.box[1])) return false
  if (!mask) return true
  const mx = Math.floor((x + cut.box[0]) / 4)
  const my = Math.floor((y + cut.box[1]) / 4)
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (mask.data[((my + dy) * mask.width + mx + dx) * 4 + 3] > 90) return true
  return false
}
function inPolygon(points, x, y) {
  let odd = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd
  }
  return odd
}
/** The pictures are in the CSS already. */
const pictureUrl = (image) => {
  const probe = h('i')
  probe.dataset.img = image
  document.body.append(probe)
  const url = getComputedStyle(probe).backgroundImage.slice(5, -2)
  probe.remove()
  return url
}
const masks = {}
for (const { image } of Object.values(CUT)) {
  if (masks[image] !== undefined) continue
  masks[image] = null
  const source = new Image()
  source.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(source.width / 4)
    canvas.height = Math.ceil(source.height / 4)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    masks[image] = context.getImageData(0, 0, canvas.width, canvas.height)
  }
  source.src = pictureUrl(image)
}
const depth = (item) => (item.plane === 'back' ? BACK_Z + item.order : footOf(item) + (item.dz ?? 0))
const pieceAt = (point, among = items) =>
  among
    .filter((item) => item.kind !== 'marker')
    .sort((a, b) => depth(b) - depth(a))
    .find((item) => painted(item, point))

street.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || event.target.closest('button, .balloon, #sheet')) {
    if (event.target.closest('.balloon') && !event.target.closest('button')) talk.skip?.()
    return
  }
  document.activeElement?.blur?.()
  if (onArrangePointer(event)) return
  if (me.locked || me.still) return
  const point = scenePoint(event)
  // On somebody: walk up to them. Anywhere else: walk there.
  const piece = pieceAt(point)
  const marker = piece?.g && groups.get(piece.g)?.marker
  me.goal = marker && !marker.hidden && point.y < 760 ? { x: xOf(marker), y: marker.y } : { x: point.x, y: clamp(FLOOR.top, point.y, FLOOR.bottom) }
  me.blocked = 0
})

/* ---------- the screen it is on ---------- */
const DEVICES = { desktop: null, tablet: [600, 900], phone: [390, 844] }
const device = $('#device')
function fit() {
  const room = $('#room')
  const size = DEVICES[settings.device]
  const width = size?.[0] ?? room.clientWidth
  const height = size?.[1] ?? room.clientHeight
  if (!width || !height) return
  zoom = size ? Math.min(1, (room.clientWidth - 24) / width, (room.clientHeight - 20) / height) : 1
  frame = layoutFraming(width, height, { thumbs: settings.device === 'phone' })
  const { stage, scale } = frame
  Object.assign(device.style, {
    width: `${width}px`,
    height: `${height}px`,
    transform: `translate(${(room.clientWidth - width * zoom) / 2}px, ${size ? 10 : 0}px) scale(${zoom})`,
  })
  device.dataset.frame = frame.frame
  device.toggleAttribute('data-touch', settings.device !== 'desktop')
  device.toggleAttribute('data-device', !!size)
  device.style.setProperty('--stage-y', `${stage.y}px`)
  device.style.setProperty('--stage-height', `${stage.height}px`)
  Object.assign(street.style, { left: `${stage.x}px`, top: `${stage.y}px`, width: `${stage.width}px`, height: `${stage.height}px` })
  street.style.setProperty('--sky', `${frame.sky + 200 * scale}px`)
  drawConsole()
}
new ResizeObserver(fit).observe($('#room'))

/* ---------- the console of tall screens, from DeckControls.tsx and DPad.tsx ---------- */
const CROSS = 'M70 8H110Q120 8 120 18V60H162Q172 60 172 70V110Q172 120 162 120H120V162Q120 172 110 172H70Q60 172 60 162V120H18Q8 120 8 110V70Q8 60 18 60H60V18Q60 8 70 8Z'
const ARMS = [['left', -1, 0, 270], ['right', 1, 0, 90], ['up', 0, -1, 0], ['down', 0, 1, 180]]
let consoleKind
function drawConsole() {
  const kind = frame.frame === 'deck' ? frame.pad : 'none'
  if (kind === consoleKind) return
  consoleKind = kind
  const box = $('#console')
  box.replaceChildren()
  if (kind === 'none') return
  const slots = Array.from({ length: 6 }, (_, i) => `M${12 + i * 17} 50 ${28 + i * 17} 10`).join('')
  const grille = `<svg class="grille" viewBox="0 0 125 60" aria-hidden="true"><path class="shine" d="${slots}" transform="translate(1.5 2)"/><path d="${slots}"/></svg>`
  const pad =
    kind === 'stick'
      ? '<div class="pad" id="stick"></div>'
      : `<div class="dpad" role="group" aria-label="Walk"><svg viewBox="0 0 180 180" aria-hidden="true"><path class="well" d="${CROSS}"/><g class="cross"><path class="side" d="${CROSS}" transform="translate(0 7)"/><path class="top" d="${CROSS}"/><circle class="dimple" cx="90" cy="90" r="17"/>${ARMS.map(([name, , , turn]) => `<path class="arrow" data-arm="${name}" d="M90 19 105 42H75Z" transform="rotate(${turn} 90 90)"/>`).join('')}</g></svg></div>`
  const buttons =
    kind === 'stick'
      ? '<button type="button" class="rubber jump" data-do="jump">Jump</button>'
      : '<div class="actions"><button type="button" class="action" data-do="use"><b class="rubber">B</b><span>Interact</span></button><button type="button" class="action" data-do="jump"><b class="rubber">A</b><span>Jump</span></button></div>'
  box.append(
    html(`<div class="console"><div class="display" aria-hidden="true"><span class="badge">Prehog Portable</span><i class="lamp"></i><div class="street-map" id="map"></div></div>
    <div class="deck-controls"><button type="button" class="ink-button gold" tabindex="-1">Ping me</button><button type="button" class="ink-button" tabindex="-1">Chats</button></div>
    <div class="deck">${pad}${grille}${buttons}</div></div>`),
  )
  const control = $('#stick, .dpad', box)
  const steer = (event) => {
    const rect = control.getBoundingClientRect()
    let x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    let y = ((event.clientY - rect.top) / rect.height) * 2 - 1
    if (kind === 'cross') [x, y] = Math.hypot(x, y) < 0.18 ? [0, 0] : Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]
    else {
      const far = Math.hypot(x, y)
      if (far > 1) [x, y] = [x / far, y / far]
      if (far < 0.15) x = y = 0
    }
    Object.assign(stick, { x, y })
    control.style.cssText = `--tilt-x:${x};--tilt-y:${y}`
    for (const [name, ax, ay] of ARMS) $(`[data-arm="${name}"]`, control)?.toggleAttribute('data-held', (ax && ax === x) || (ay && ay === y))
  }
  const release = () => {
    Object.assign(stick, { x: 0, y: 0 })
    control.style.cssText = ''
    $$('[data-held]', control).forEach((arrow) => arrow.removeAttribute('data-held'))
  }
  control.addEventListener('pointerdown', (event) => {
    control.setPointerCapture(event.pointerId)
    steer(event)
  })
  control.addEventListener('pointermove', (event) => control.hasPointerCapture(event.pointerId) && steer(event))
  control.addEventListener('lostpointercapture', release)
  box.onmousedown = (event) => event.preventDefault()
  box.onclick = (event) => {
    const what = event.target.closest('[data-do]')?.dataset.do
    if (what === 'jump') jump()
    if (what === 'use') talk.skip ? talk.skip() : pressable('E')?.click()
  }
}
let mapItems
function drawMap() {
  const map = $('#map')
  if (!map) return
  if (mapItems !== items || !map.childElementCount) {
    mapItems = items
    map.innerHTML = `${items.filter((item) => item.kind === 'marker').map((item) => `<b class="stop" style="left:${(xOf(item) / settings.width) * 100}%"></b>`).join('')}<b class="me" style="left:0"></b>`
  }
  $('.me', map).style.left = `${(me.x / settings.width) * 100}%`
}

/* ---------- on paper: what is behind the last choice today ---------- */
const sheet = {
  open: false,
  show() {
    this.open = true
    this.back = active
    $('#sheet').hidden = false
    $('#sheet button').focus()
  },
  hide() {
    this.open = false
    $('#sheet').hidden = true
    held.clear()
  },
}
$('#sheet').addEventListener('click', (event) => {
  if (event.target.id === 'sheet' || event.target.closest('button')) sheet.hide()
})

/* ---------- starting over ---------- */
let run = 0
function restart({ keep = false } = {}) {
  run++
  forget()
  talk.close()
  talk.box.replaceChildren()
  talk.shell = null
  active = null
  heard.clear()
  items = layout()
  Object.assign(me, { locked: false, still: false, riding: false, goal: null, up: 0, hop: 0, hopping: false, acting: false, z: null, dir: keep ? me.dir : 1 })
  if (!keep) Object.assign(me, { x: 300, y: 800 })
  carry(null)
  wear(1)
  move('idle')
  camera.tween = null
  buildWorld()
  startVariant()
  mapItems = null
}
