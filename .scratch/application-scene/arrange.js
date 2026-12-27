/* Arrange mode: put pieces and ideas where you see a fit. Nothing here is part of the design. */

const PIECES = [
  ['waver', 'Gatekeeper', 0.9], ['plank_hog', 'Carpenter', 0.9], ['drill', 'Driller', 0.5], ['forklift', 'Forklift', 0.44], ['foreman', 'Foreman', 0.52],
  ['back_hog', 'Hog from behind', 0.9], ['placard', 'Hog with a sign', 0.9], ['barrier', 'Barrier', 0.42], ['cone', 'Cone', 0.62], ['crate', 'Crate', 0.6],
  ['crates3', 'Three crates', 0.5], ['pile', 'Crate pile', 0.44], ['barrow', 'Wheelbarrow', 0.52], ['mound', 'Dirt', 0.8], ['ladder', 'Ladder', 1],
  ['scaffold', 'Scaffold', 1], ['scaffold_slim', 'Slim scaffold', 1], ['scaffold_wide', 'Wide scaffold', 1], ['hoist', 'Hoist', 0.37, 'back'],
  ['platform_l', 'Left platform', 0.8, 'back'], ['platform_r', 'Right platform', 0.8, 'back'], ['wheel', 'Wheel', 0.5], ['table', 'Table', 0.92],
]
const SAVED = ['id', 'kind', 'cut', 'sheet', 'x', 'y', 's', 'flip', 'plane', 'dz', 't', 'g', 'spot', 'lead', 'role', 'life', 'loose', 'kick', 'rolls', 'words', 'levels', 'base', 'hidden']

let on = false
let chosen = null
let past = []
let tab = 'ideas'
const arranging = () => on
const tray = $('#tray')
const handles = $('#handles')

/** What was made of the layout in story.js, if anything. */
let kept = fresh ? null : store.get('layout')
function layout() {
  // The crate pile only talks in one of the variants. While arranging its marker is there, to be placed.
  return (kept ?? SITE()).map((item) => ({ ...item, ...(item.id === 'pile-marker' ? { hidden: !on } : {}) }))
}
const plain = (list) => list.filter((item) => !item.temp).map((item) => Object.fromEntries(SAVED.filter((key) => item[key] !== undefined && item[key] !== false).map((key) => [key, item[key]])))
function saveLayout() {
  kept = plain(items)
  if (!fresh) store.set('layout', kept)
}
function remember() {
  past.push(JSON.stringify(plain(items)))
  if (past.length > 60) past.shift()
  drawTray()
}
function undo() {
  const before = past.pop()
  if (!before) return
  items = JSON.parse(before)
  chosen = null
  buildWorld()
  saveLayout()
  drawTray()
}

function arrange(next) {
  if (on === next) return
  on = next
  $('#arrange').setAttribute('aria-pressed', String(on))
  $('#arrange span').textContent = on ? 'Done, let me play' : 'Arrange the site'
  document.documentElement.toggleAttribute('data-arranging', on)
  tray.hidden = !on
  chosen = null
  // From the real layout, not from wherever the story moved things.
  restart({ keep: true })
  if (on) {
    items = layout()
    buildWorld()
    camera.pan = camera.x
    drawTray()
  } else camera.pan = null
}

/* ---------- the tray ---------- */
function thumb(name) {
  const box = h('span', 'thumb')
  if (name === 'flag') {
    const sheet = h('i', 'sheet')
    sheet.dataset.sheet = 'flag'
    sheet.style.cssText = `--size:84px;--n:${D.sheets.flag.n};animation:none;background-position-x:${-84 * 7}px`
    box.append(sheet)
    return box
  }
  const [x0, y0, x1, y1] = CUT[name].box
  box.append(picture(name, Math.min(92 / (x1 - x0), 58 / (y1 - y0))))
  return box
}
function drawTray() {
  if (!on) return
  $$('[data-tab]', tray).forEach((button) => button.setAttribute('aria-selected', String(button.dataset.tab === tab)))
  $('#undo').disabled = !past.length
  const list = $('#tiles')
  if (list.dataset.shows === tab) return hint()
  list.dataset.shows = tab
  list.scrollLeft = 0
  list.replaceChildren(
    ...(tab === 'ideas'
      ? Object.entries(IDEAS).map(([key, idea]) => tile(key, idea.name, idea.about, idea.thumb))
      : PIECES.map(([cut, name]) => tile(cut, name, '', cut))),
  )
  hint()
}
/** Fades the edge as long as there is more to scroll to. */
function hint() {
  const list = $('#tiles')
  list.toggleAttribute('data-more', list.scrollLeft + list.clientWidth < list.scrollWidth - 4)
}
$('#tiles').addEventListener('scroll', hint)
new ResizeObserver(hint).observe($('#tiles'))
$('[data-tab="ideas"] small').textContent = Object.keys(IDEAS).length
$('[data-tab="pieces"] small').textContent = PIECES.length
function tile(key, name, about, picture) {
  const node = h('button', about ? 'tile idea' : 'tile', thumb(picture), h('b', '', name), about ? h('small', '', about) : null)
  node.type = 'button'
  node.dataset.key = key
  return node
}
/** The pieces of it, standing at this point. */
function make(key, x, y) {
  const t = clamp(0, x / settings.width, 1)
  const base = x - (settings.width - BASE) * t
  if (tab === 'ideas') return IDEAS[key].make(base, y).map((item) => ({ ...item, t, spot: key }))
  const [cut, , s, plane] = PIECES.find(([name]) => name === key)
  const item = { ...stand(cut, base, y, s, plane ? { plane } : {}), t }
  if (cut === 'placard') item.words = ['THIS WAY']
  if (cut === 'hoist') item.y = 8
  return [item]
}
function add(key, x, y) {
  remember()
  const id = newId(key)
  const made = make(key, x, y).map((item, index) => ({ ...item, id: `${id}-${index}`, ...(tab === 'ideas' ? { g: id } : {}) }))
  items.push(...made)
  made.forEach(mount)
  regroup()
  walls = undefined
  mapItems = null
  choose(made.find((item) => item.lead) ?? made[0])
  if (!reduced()) made.forEach((item, index) => item.body && fall(item.body, 160, index * 50))
  saveLayout()
  return made
}
/** Somewhere in view that is still free: next to everybody, not in front of them, and away from the other markers. */
function roomFor(key) {
  const width = viewWidth()
  const others = items.filter((item) => !item.hidden && !item.loose)
  const box = (item) => ({ x1: xOf(item), y1: item.y, x2: xOf(item) + sizeOf(item).w * item.s, y2: item.y + sizeOf(item).h * item.s })
  const shared = (a, b) => Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1))
  let best
  for (const y of [740, 830, 920])
    for (let x = camera.x + 130; x < camera.x + width - 130; x += 50) {
      let cost = Math.abs(x - camera.x - width / 2) / width + (y - 740) / 600
      for (const item of make(key, x, y)) {
        if (item.kind === 'marker') {
          if (hits(xOf(item), item.y) || xOf(item) < 80 || xOf(item) > settings.width - 80) cost += 4
          for (const other of others) if (other.kind === 'marker') cost += Math.max(0, 1 - Math.hypot(xOf(item) - xOf(other), (item.y - other.y) * 2.2) / 270) * 6
          continue
        }
        const mine = box(item)
        if (mine.x1 < 0 || mine.x2 > settings.width) cost += 2
        for (const other of others) {
          if (other.kind === 'marker') cost += xOf(other) > mine.x1 - 40 && xOf(other) < mine.x2 + 40 && Math.abs(footOf(item) - other.y) < 60 ? 3 : 0
          else if ((other.plane === 'back') === (item.plane === 'back')) cost += (shared(mine, box(other)) / ((mine.x2 - mine.x1) * (mine.y2 - mine.y1))) * 3
        }
      }
      if (!best || cost < best.cost) best = { cost, x, y }
    }
  return best
}

let pulled = null
tray.addEventListener('pointerdown', (event) => {
  const node = event.target.closest('.tile')
  if (!node || event.button !== 0) return
  pulled = { key: node.dataset.key, node, x: event.clientX, y: event.clientY, id: event.pointerId }
})
addEventListener('pointermove', (event) => {
  if (!pulled || pulled.id !== event.pointerId) return
  if (!pulled.ghost) {
    // Sideways scrolls the tray on a touch screen, up pulls something out of it.
    if (Math.hypot(event.clientX - pulled.x, event.clientY - pulled.y) < 8) return
    pulled.ghost = pulled.node.querySelector('.thumb').cloneNode(true)
    pulled.ghost.classList.add('ghost')
    document.body.append(pulled.ghost)
  }
  pulled.ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -80%)`
})
addEventListener('pointerup', (event) => {
  if (!pulled || pulled.id !== event.pointerId) return
  const { ghost, key } = pulled
  pulled = null
  if (!ghost) return
  ghost.remove()
  const box = street.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return
  const point = scenePoint(event)
  add(key, point.x, clamp(FLOOR.top - 60, point.y, 1060))
  tray.dataset.dropped = ''
  setTimeout(() => delete tray.dataset.dropped)
})
addEventListener('pointercancel', () => {
  pulled?.ghost?.remove()
  pulled = null
})
tray.addEventListener('click', (event) => {
  const { target } = event
  if (target.closest('[data-tab]')) {
    tab = target.closest('[data-tab]').dataset.tab
    return drawTray()
  }
  const node = target.closest('.tile')
  if (node && !('dropped' in tray.dataset)) {
    const { x, y } = roomFor(node.dataset.key)
    add(node.dataset.key, x, y)
  }
  if (target.closest('#undo')) undo()
  if (target.closest('#reset')) {
    remember()
    kept = null
    if (!fresh) store.set('layout', null)
    items = layout()
    chosen = null
    buildWorld()
    drawTray()
  }
  if (target.closest('#copy')) exportLayout()
})
$('#tiles').addEventListener('wheel', (event) => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  $('#tiles').scrollLeft += event.deltaY
  event.preventDefault()
})

/* ---------- on the site ---------- */
/** A marker counts as its ring. It is in front, so it is easy to grab. */
const markerAt = (point) =>
  items.filter((item) => item.kind === 'marker' && !item.hidden).find((item) => Math.hypot((point.x - xOf(item)) / (98 * settings.marker), (point.y - item.y) / (36 * settings.marker)) < 1)
const under = (point) => markerAt(point) ?? pieceAt(point)

function choose(item) {
  chosen = item ?? null
  for (const other of items) {
    if (other.kind === 'marker') other.el.toggleAttribute('data-chosen', other === chosen)
    else edges(other, other === chosen)
    other.el.toggleAttribute('data-chosen', other === chosen)
  }
  drawHandles()
}
/** The one who talks takes everything along that belongs to them. Anything else goes alone. */
const crowd = (item, alone) => (!alone && item.lead && item.g ? items.filter((other) => other.g === item.g) : [item])

function onArrangePointer(event) {
  if (!on) return false
  if (event.target.closest('#handles')) return true
  const start = scenePoint(event)
  const hit = under(start)
  if (hit !== chosen) choose(hit)
  street.setPointerCapture(event.pointerId)
  const pan = camera.x
  const from = { x: event.clientX, y: event.clientY }
  const party = hit ? crowd(hit, event.altKey).map((item) => ({ item, x: item.x, y: item.y })) : []
  const k = (street.getBoundingClientRect().width / frame.stage.width) * frame.scale
  let moved = false
  const drag = (next) => {
    const dx = (next.clientX - from.x) / k
    const dy = (next.clientY - from.y) / k
    if (!moved && Math.hypot(dx, dy) < 4) return
    if (!moved && hit) remember()
    moved = true
    if (!hit) {
      camera.pan = limit(pan - dx)
      return
    }
    const shift = camera.x - pan
    for (const { item, x, y } of party) {
      item.x = x + dx + shift
      item.y = item.kind === 'marker' ? clamp(FLOOR.top + 14, y + dy, FLOOR.bottom - 6) : y + dy
      place(item)
    }
    drawHandles()
  }
  const drop = () => {
    street.removeEventListener('pointermove', drag)
    street.removeEventListener('pointerup', drop)
    street.removeEventListener('pointercancel', drop)
    walls = undefined
    mapItems = null
    if (moved && hit) saveLayout()
  }
  street.addEventListener('pointermove', drag)
  street.addEventListener('pointerup', drop)
  street.addEventListener('pointercancel', drop)
  return true
}
street.addEventListener('pointermove', (event) => {
  if (!on || event.buttons) return
  street.style.cursor = under(scenePoint(event)) ? 'grab' : 'default'
})
street.addEventListener(
  'wheel',
  (event) => {
    if (!on) return
    event.preventDefault()
    camera.pan = limit(camera.x + (event.deltaX || event.deltaY) / frame.scale)
    drawHandles()
  },
  { passive: false },
)

const change = {
  size(item, by) {
    if (item.kind === 'marker') return
    const middle = item.x + (sizeOf(item).w * item.s) / 2
    const foot = footOf(item)
    item.s = Math.round(clamp(0.1, item.s * by, 5) * 1000) / 1000
    item.x = middle - (sizeOf(item).w * item.s) / 2
    item.y += foot - footOf(item)
    draw(item)
  },
  flip(item) {
    item.flip = !item.flip
    draw(item)
  },
  depth(item, by) {
    if (item.plane === 'back') {
      const wall = items.filter((other) => other.plane === 'back').sort((a, b) => a.order - b.order)
      const index = wall.indexOf(item)
      const other = wall[index + by]
      if (other) [item.order, other.order] = [other.order, item.order]
      if (other) place(other)
      // Saved in this order.
      items.sort((a, b) => a.order - b.order)
    } else item.dz = (item.dz ?? 0) + by * 40
  },
  plane(item) {
    item.plane = item.plane === 'back' ? 'floor' : 'back'
    item.el.dataset.layoutPlane = item.plane === 'back' ? 'backdrop' : 'floor'
  },
  copy(item) {
    if (item.kind === 'marker') return
    const twin = { ...Object.fromEntries(SAVED.map((key) => [key, item[key]])), id: newId('copy'), x: item.x + 60, y: item.y + 16, g: undefined, spot: undefined, lead: undefined }
    items.push(twin)
    mount(twin)
    choose(twin)
  },
  remove(item) {
    // Without the one who talks, the marker has nobody.
    const gone = item.lead ? items.filter((other) => other.g === item.g && other.kind === 'marker').concat(item) : [item]
    gone.forEach((other) => other.el.remove())
    items = items.filter((other) => !gone.includes(other))
    choose(null)
  },
  nudge(item, dx, dy, alone) {
    for (const other of crowd(item, alone)) {
      other.x += dx
      other.y = other.kind === 'marker' ? clamp(FLOOR.top + 14, other.y + dy, FLOOR.bottom - 6) : other.y + dy
      place(other)
    }
  },
}
function edit(what, ...rest) {
  if (!chosen) return
  const item = chosen
  remember()
  change[what](item, ...rest)
  if (items.includes(item)) {
    place(item)
    if (chosen === item) choose(item)
  }
  regroup()
  walls = undefined
  mapItems = null
  saveLayout()
}

/* ---------- the little bar over what is chosen ---------- */
const TOOLS = [
  ['minus', 'Smaller (−)', () => edit('size', 1 / 1.06)], ['plus', 'Bigger (+)', () => edit('size', 1.06)], ['flip-horizontal-2', 'Flip (F)', () => edit('flip')],
  ['send-to-back', 'Further back ([)', () => edit('depth', -1)], ['bring-to-front', 'Further forward (])', () => edit('depth', 1)],
  ['layers-2', 'Back wall or ground (G)', () => edit('plane')], ['copy', 'Duplicate (⌘D)', () => edit('copy')], ['trash-2', 'Remove (⌫)', () => edit('remove')],
]
handles.append(
  ...TOOLS.map(([name, label, run]) => {
    const button = html(`<button type="button" title="${label}" aria-label="${label}">${icon(name)}</button>`)
    button.addEventListener('click', run)
    return button
  }),
  h('output', ''),
)
function drawHandles() {
  handles.hidden = !on || !chosen
  if (handles.hidden) return
  const small = chosen.kind === 'marker'
  $$('button', handles).forEach((button, index) => (button.hidden = small && index < 7))
  $('output', handles).textContent = small ? 'Marker' : chosen.plane === 'back' ? 'Back wall' : 'On the ground'
  const width = small ? 0 : sizeOf(chosen).w * chosen.s
  const x = (xOf(chosen) + width / 2 - camera.x) * frame.scale
  const y = frame.sky + (small ? chosen.y - 60 : chosen.y) * frame.scale
  const half = handles.offsetWidth / 2
  handles.style.transform = `translate(${Math.round(clamp(8, x - half, frame.stage.width - half * 2 - 8))}px, ${Math.round(clamp(8, y - handles.offsetHeight - 12, frame.stage.height - handles.offsetHeight - 8))}px)`
}
onTick = drawHandles

function onArrangeKey(event) {
  if (!on) return false
  const step = event.shiftKey ? 20 : 4
  const way = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.code]
  if (way) {
    event.preventDefault()
    if (chosen) edit('nudge', ...way, false)
    else camera.pan = limit(camera.x + way[0] * 12)
    return true
  }
  const does = {
    Escape: () => (chosen ? choose(null) : arrange(false)), Backspace: () => edit('remove'), Delete: () => edit('remove'), Minus: () => edit('size', 1 / 1.06), Equal: () => edit('size', 1.06),
    KeyF: () => edit('flip'), BracketLeft: () => edit('depth', -1), BracketRight: () => edit('depth', 1), KeyG: () => edit('plane'),
  }[event.code]
  if (does) {
    event.preventDefault()
    does()
  }
  return !(event.target instanceof HTMLButtonElement && ['Enter', 'Space', 'Tab'].includes(event.code))
}
addEventListener('keydown', (event) => {
  if (!on || !(event.metaKey || event.ctrlKey) || typingIn(event.target)) return
  if (event.code === 'KeyZ') {
    event.preventDefault()
    undo()
  }
  if (event.code === 'KeyD') {
    event.preventDefault()
    edit('copy')
  }
})

/* ---------- to hand it over ---------- */
/** The same units as the layouts in the app: percent of the site. */
function exportLayout() {
  const W = settings.width
  const pc = (value, whole) => Math.round((value / whole) * 100000) / 1000
  const list = plain(items)
  const text = JSON.stringify(
    {
      scene: 'application', width: W, marker: settings.marker, variant: settings.variant, names: settings.names,
      elements: items.filter((item) => item.kind !== 'marker' && !item.temp).map((item) => ({
        id: item.id, picture: item.kind === 'cut' ? CUT[item.cut].image : item.kind, ...(item.cut && CUT[item.cut].clip ? { part: item.cut } : {}),
        x: pc(xOf(item), W), y: pc(item.y, H), scale: item.s, plane: item.plane === 'back' ? 'backdrop' : 'floor',
        ...(item.flip ? { flipX: true } : {}), ...(item.plane !== 'back' ? { depthY: pc(footOf(item) + (item.dz ?? 0), H) } : {}), ...(item.g ? { group: item.g } : {}),
      })),
      markers: items.filter((item) => item.kind === 'marker').map((item) => ({ encounter: groups.get(item.g)?.spot, x: pc(xOf(item), W), y: pc(item.y, H) })),
      restore: list,
    },
    null,
    1,
  )
  const box = $('#export')
  $('textarea', box).value = text
  box.showModal()
  $('textarea', box).select()
}
$('#export').addEventListener('click', async (event) => {
  const box = $('#export')
  if (event.target === box || event.target.closest('[data-close]')) return box.close()
  if (!event.target.closest('[data-copy]')) return
  const area = $('textarea', box)
  area.select()
  try {
    await navigator.clipboard.writeText(area.value)
  } catch {
    document.execCommand('copy')
  }
  event.target.closest('[data-copy]').textContent = 'Copied'
  setTimeout(() => ($('[data-copy]', box).textContent = 'Copy'), 1500)
})

/* ---------- the bar ---------- */
const bar = $('#bar')
function drawBar() {
  $$('[data-set]', bar).forEach((button) => {
    const [key, value] = button.dataset.set.split(':')
    button.setAttribute('aria-pressed', String(String(settings[key]) === value))
  })
  $('#what').textContent = on ? 'Drag anything on the site. Ideas work as soon as you press Done.' : `${VARIANTS[settings.variant].what}${state.putBack ? ' What you removed is back for this one.' : ''}`
  $('#marker').value = settings.marker
  $('#marker-size').textContent = `${Math.round(settings.marker * 100)}%`
  $('#less').setAttribute('aria-pressed', String(settings.less))
  document.documentElement.toggleAttribute('data-less', settings.less)
}
$('#variants').append(
  ...Object.entries(VARIANTS).map(([key, { name }]) => {
    const button = h('button', '', name)
    button.type = 'button'
    button.dataset.set = `variant:${key}`
    return button
  }),
)
bar.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  button.blur()
  if (button.dataset.set) {
    const [key, value] = button.dataset.set.split(':')
    const before = settings[key]
    settings[key] = key === 'width' ? Number(value) : value
    if (key === 'width') me.x = clamp(60, me.x, settings.width - 60)
    if (key === 'variant') {
      if (on) arrange(false)
      restart()
    } else if (key === 'width' && before !== settings.width) {
      if (on) {
        buildWorld()
        camera.pan = limit(camera.x)
      } else restart({ keep: true })
    } else if (key === 'names') talk.rename()
    else if (key === 'device') fit()
  }
  if (button.id === 'arrange') arrange(!on)
  if (button.id === 'again') {
    if (on) arrange(false)
    restart()
  }
  if (button.id === 'less') {
    settings.less = !settings.less
    if (!on) restart({ keep: true })
  }
  if (button.id === 'today') {
    const shown = button.getAttribute('aria-pressed') === 'true'
    button.setAttribute('aria-pressed', String(!shown))
    $('#before').hidden = shown
  }
  saveSettings()
  drawBar()
})
$('#marker').addEventListener('input', (event) => {
  settings.marker = Number(event.target.value)
  world.style.setProperty('--marker-size', settings.marker)
  saveSettings()
  drawBar()
})
$('#marker').addEventListener('change', (event) => event.target.blur())
$('#before').addEventListener('click', () => $('#today').click())

/* ---------- go ---------- */
fit()
restart()
if (params.has('at')) {
  // Straight to somebody, for screenshots.
  const group = [...groups.values()].find((one) => one.spot === params.get('at'))
  if (group?.marker) Object.assign(me, { x: xOf(group.marker), y: group.marker.y })
}
if (params.has('x')) me.x = Number(params.get('x'))
if (params.has('y')) me.y = Number(params.get('y'))
if (params.has('arrange')) arrange(true)
drawBar()
requestAnimationFrame(tick)
