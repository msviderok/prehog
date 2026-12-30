// Traces the silhouettes of the pieces that light up at an encounter. Run it again when one of the pictures changes:
//   node scripts/trace-outlines.mjs
import { readFile, writeFile } from 'node:fs/promises'
import { PNG } from 'pngjs'

const PIECES = {
  '/_authed/main/': [
    'experience.png',
    'pet.png',
    'temp1_with_table.png',
    'temp2.png',
    'street_placard.png',
    'street_painter.png',
    'street_classroom.png',
  ],
  '/_authed/experience/': ['stage1.png', 'stage2.png', 'stage3.png', 'stage4.png'],
}
const OUTPUT = 'src/routes/_authed/-components/scene-geometry/outlines.gen.json'
/** Gaps up to twice this wide are bridged, or the line would follow every single spike. In px of the picture. */
const BRIDGE = 7
/** How far the line stays away from the picture. */
const AWAY = 1
const PAD = BRIDGE + AWAY + 4

/** Everything within `radius` of a filled pixel. */
function grow(mask, width, height, radius) {
  const next = new Uint8Array(mask.length)
  const r2 = radius * radius
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (dx * dx + dy * dy <= r2 && nx >= 0 && ny >= 0 && nx < width && ny < height) next[ny * width + nx] = 1
        }
    }
  return next
}
const invert = (mask) => mask.map((filled) => 1 - filled)

/** Follows the outer edges, with the filled side on the right. One closed loop per separate part. */
function edges(mask, width, height) {
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : mask[y * width + x])
  const from = new Map()
  const add = (a, b) => from.set(a.join(), [...(from.get(a.join()) ?? []), b])
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!at(x, y)) continue
      if (!at(x, y - 1)) add([x, y], [x + 1, y])
      if (!at(x + 1, y)) add([x + 1, y], [x + 1, y + 1])
      if (!at(x, y + 1)) add([x + 1, y + 1], [x, y + 1])
      if (!at(x - 1, y)) add([x, y + 1], [x, y])
    }
  const loops = []
  while (from.size) {
    const start = from.keys().next().value
    const loop = []
    let key = start
    do {
      const next = from.get(key)
      const point = next.pop()
      if (!next.length) from.delete(key)
      loop.push(point)
      key = point.join()
    } while (key !== start)
    loops.push(loop)
  }
  return loops
}

const area = (loop) =>
  loop.reduce((sum, [x, y], i) => {
    const [nx, ny] = loop[(i + 1) % loop.length]
    return sum + (x * ny - nx * y) / 2
  }, 0)

/** Averages the pixel steps away. */
const smooth = (loop, reach = 5) =>
  loop.map((_, i) => {
    let x = 0
    let y = 0
    for (let k = -reach; k <= reach; k++) {
      const point = loop[(i + k + loop.length) % loop.length]
      x += point[0]
      y += point[1]
    }
    return [x / (reach * 2 + 1), y / (reach * 2 + 1)]
  })

/** Douglas-Peucker. */
function simplify(points, tolerance) {
  if (points.length < 3) return points
  const [ax, ay] = points[0]
  const [bx, by] = points.at(-1)
  const length = Math.hypot(bx - ax, by - ay)
  let far = 0
  let index = 0
  points.forEach(([x, y], i) => {
    const distance = length
      ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length
      : Math.hypot(x - ax, y - ay)
    if (distance > far) [far, index] = [distance, i]
  })
  if (far <= tolerance) return [points[0], points.at(-1)]
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)]
}

async function trace(file) {
  const png = PNG.sync.read(await readFile(file))
  const width = png.width + PAD * 2
  const height = png.height + PAD * 2
  let mask = new Uint8Array(width * height)
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++)
      // Shadows painted under a piece are see-through. They are not part of it.
      if (png.data[(y * png.width + x) * 4 + 3] > 150) mask[(y + PAD) * width + x + PAD] = 1
  mask = grow(mask, width, height, BRIDGE + AWAY)
  mask = invert(grow(invert(mask), width, height, BRIDGE))
  return edges(mask, width, height)
    .filter((loop) => area(loop) > 400)
    .map((loop) => {
      const points = simplify([...smooth(loop), smooth(loop)[0]], 0.45).slice(0, -1)
      const text = points.map(([x, y]) => `${(x - PAD).toFixed(1)} ${(y - PAD).toFixed(1)}`.replaceAll('.0', ''))
      return `M${text.join('L')}Z`
    })
    .join('')
}

const outlines = {}
for (const [route, pieces] of Object.entries(PIECES)) {
  outlines[route] = {}
  for (const piece of pieces) outlines[route][piece] = await trace(`src/routes${route}-assets/${piece}`)
}
await writeFile(OUTPUT, `${JSON.stringify(outlines, null, 2)}\n`)
console.log(OUTPUT, JSON.stringify(outlines).length, 'bytes')
