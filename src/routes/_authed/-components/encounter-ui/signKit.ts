const SVGNS = 'http://www.w3.org/2000/svg'
let context: CanvasRenderingContext2D | null = null
function measure(text: string) {
  context ??= document.createElement('canvas').getContext('2d')
  if (!context) throw new Error('Could not measure marquee lettering')
  context.font = '800 64px Grandstander'
  return context.measureText(text).width
}

function kit() {
  const ink = 'var(--ink)',
    sockets: [number, number, number][] = []
  const path = (d: string, fill: string, width = 4.5, stroke = ink) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
  const line = (d: string, stroke: string, width = 3) => path(d, 'none', width, stroke)
  const offset = (x: number | string, y: number | string, art: string) =>
    `<g transform="translate(${x} ${y})">${art}</g>`
  const slab = (d: string, face: string, edge: string) => offset(2, 7, path(d, edge)) + path(d, face)
  const dot = (x: number, y: number, r: number, color: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
  function rail(d: string, count: number, radius = 7.5) {
    const c = document.createElementNS(SVGNS, 'path')
    c.setAttribute('d', d)
    const L = c.getTotalLength()
    for (let i = 0; i < count; i++) {
      const { x, y } = c.getPointAtLength((L * i) / Math.max(1, count - 1))
      sockets.push([x, y, radius])
    }
  }
  const lamps = () =>
    sockets
      .map(([x, y, r], i) =>
        offset(
          x.toFixed(1),
          y.toFixed(1),
          dot(0, 1, r + 2, ink) +
            dot(0, 0, r, 'var(--sign-bulb-glass)') +
            `<g class="sk-beam" style="--when:${115 + Math.round((i * 700) / Math.max(1, sockets.length - 1))}ms">${dot(0, 0, r, 'var(--sign-bulb-lit)')}${dot(-0.7, -0.9, r * 0.7, 'var(--sign-bulb-core)')}</g>` +
            dot(-r * 0.32, -r * 0.36, r * 0.31, 'var(--sign-white)'),
        ),
      )
      .join('')
  const sparkle = (x: number, y: number, s: number, delay: number) =>
    offset(
      x,
      y,
      `<g transform="scale(${s})"><g class="sk-spark" style="--when:${delay}ms">${path('M0 -17 Q2 -3 13 0 Q2 2 0 17 Q-2 3 -13 0 Q-2 -2 0 -17Z', 'var(--sign-white)', 2)}</g></g>`,
    )
  // bouncy extruded word, centred at (x,y); size = cap height-ish in px
  function title(
    word: string,
    x: number,
    y: number,
    size: number,
    color: string,
    { slope = 0, rise = 0, gap = 2, colors }: { slope?: number; rise?: number; gap?: number; colors?: string[] } = {},
  ) {
    const ws = [...word].map((ch) => measure(ch) * 0.92)
    const dy = [-1, 2, -5, 2, -2, 2, -2, 2, -1, 1, -2, 2]
    const tilt = [-5, 4, -3, 4, -4, 2, -3, 4, -4, 3, -3, 4]
    let left = -ws.reduce((s, w) => s + w + gap, 0) / 2
    const half = -left || 1
    const glyphs = [...word]
      .map((ch, i) => {
        const cx = left + ws[i]! / 2 + gap / 2
        left += ws[i]! + gap
        const t = cx / half,
          ang = tilt[i % 12]! + t * rise * 0.66
        const txt = `<text stroke="var(--ink)" stroke-width="5.5" paint-order="stroke" text-anchor="middle"`
        const col = colors ? colors[i % colors.length] : color
        return offset(
          cx.toFixed(1),
          dy[i % 12]! + rise * t * t,
          `<g transform="rotate(${ang} 0 -18)"><g class="sk-glyph" style="--when:${285 + i * 51}ms">
        ${txt} x="2" y="5" fill="var(--ink)">${ch}</text>${txt} fill="var(--sign-letter-idle)">${ch}</text>${txt} class="sk-front" fill="${col}">${ch}</text></g></g>`,
        )
      })
      .join('')
    return offset(
      x,
      y,
      `<g transform="rotate(${slope}) scale(${size / 64})" font-family="Grandstander, sans-serif" font-weight="800" font-size="64">${glyphs}</g>`,
    )
  }
  return { ink, path, line, offset, slab, dot, rail, lamps, sparkle, title, sockets }
}
const svgWrap = (inner: string, label: string) =>
  `<svg viewBox="0 0 480 176" width="480" height="176" role="img" aria-label="${label}" stroke-linejoin="round" stroke-linecap="round"><g class="sk-panel">${inner}</g></svg>`

export const SIGN = {
  cx1,
  // Application: an envelope with a wax-seal star; stripes echo the shop's yellow awning
  application() {
    const k = kit(),
      cream = 'var(--paper)'
    const body = 'M42 62 H438 Q456 62 456 80 V148 Q456 166 438 166 H42 Q24 166 24 148 V80 Q24 62 42 62Z'
    const flap = 'M44 66 L240 6 L436 66 Z'
    let stripes = ''
    for (let x = 52; x < 440; x += 26) stripes += k.line(`M${x} 72 L${x} 158`, 'var(--sign-envelope-stripe)', 9)
    const art =
      k.slab(flap, cream, 'var(--sign-envelope-flap-edge)') +
      k.line('M80 60 L240 16 L400 60', 'var(--sign-envelope-flap-line)', 3) +
      k.slab(body, 'var(--sign-envelope)', 'var(--sign-envelope-edge)') +
      `<g clip-path="path('${body}')">${stripes}</g>` +
      k.path(body, 'none', 4.5) +
      k.path(
        'M58 88 Q58 80 66 80 H414 Q422 80 422 88 V142 Q422 150 414 150 H66 Q58 150 58 142Z',
        'var(--sign-envelope-panel)',
        4,
      ) +
      k.offset(
        240,
        40,
        k.path('M0 -19 L5 -6 L19 -6 L8 3 L12 17 L0 9 L-12 17 L-8 3 L-19 -6 L-5 -6Z', 'var(--coral)', 3.5),
      ) +
      k.line('M226 52 Q240 60 254 52', 'var(--sign-seal-edge)', 4)
    k.rail('M70 58 L206 18', 6)
    k.rail('M274 18 L410 58', 6)
    k.rail('M48 160 L432 160', 15, 7)
    return svgWrap(
      art +
        k.lamps() +
        k.title('Application', 240, 137, 44, cream) +
        k.sparkle(408, 30, 0.8, 1300) +
        k.sparkle(72, 150, 0.7, 4100),
      'Application',
    )
  },
  // Café: a mug on a saucer; steam curls carry the bulbs
  cafe() {
    const k = kit(),
      cream = 'var(--paper)'
    const mug = 'M84 56 H364 V128 Q364 166 326 166 H122 Q84 166 84 128Z'
    const handle = 'M362 76 Q430 72 430 110 Q430 148 362 146 V126 Q406 128 406 110 Q406 94 362 96Z'
    const saucer = 'M40 160 Q224 150 410 160 Q404 176 380 176 H70 Q46 176 40 160Z'
    const steam = (x: number) => `M${x} 50 Q${x - 16} 38 ${x} 26 Q${x + 16} 14 ${x} 2`
    const art =
      k.slab(saucer, 'var(--coral)', 'var(--sign-coral-edge)') +
      k.slab(handle, 'var(--sign-mug)', 'var(--sign-mug-edge)') +
      k.slab(mug, 'var(--sign-mug)', 'var(--sign-mug-edge)') +
      k.path('M104 78 H344 V132 Q344 148 328 148 H120 Q104 148 104 132Z', 'var(--sign-hanger-edge)', 4) +
      k.line('M96 66 H352', 'var(--sign-coffee-line)', 5) +
      k.line(steam(170), 'var(--sign-mug)', 6) +
      k.line(steam(224), 'var(--sign-mug)', 6) +
      k.line(steam(278), 'var(--sign-mug)', 6)
    k.rail(steam(170), 4, 6.5)
    k.rail(steam(224), 4, 6.5)
    k.rail(steam(278), 4, 6.5)
    k.rail('M100 66 L348 66', 11, 6.5)
    return svgWrap(art + k.lamps() + k.title('Café', 224, 130, 62, cream) + k.sparkle(392, 84, 0.8, 1200), 'Café')
  },
  // Wardrobe: a coat hanger carrying a two-sided board (Wardrobe/teacup ⇄ Closet/eagle)
  wardrobe(face: string, edge: string, word: string, glyph: 'tea' | 'eagle') {
    const k = kit(),
      cream = 'var(--paper)'
    const hook = 'M240 54 L240 40 Q240 16 262 14 Q284 14 284 34 Q284 48 270 50'
    const bar = 'M240 50 L44 96 Q30 100 44 104 H436 Q450 100 436 96 Z'
    const board = 'M60 104 H420 Q438 104 438 122 V150 Q438 168 420 168 H60 Q42 168 42 150 V122 Q42 104 60 104Z'
    const tea = k.offset(
      86,
      136,
      k.path('M-18 -12 H14 V4 Q14 16 -2 16 Q-18 16 -18 4Z', cream, 3.5) +
        k.path('M14 -6 Q26 -6 26 2 Q26 10 14 8', 'none', 3.5) +
        k.line('M-8 -22 Q-12 -28 -6 -32 M4 -22 Q0 -28 6 -32', cream, 3),
    )
    const eagle = k.offset(
      86,
      136,
      k.path('M-20 6 Q-24 -16 0 -20 Q20 -20 22 -4 L34 0 L20 6 Q8 14 -20 6Z', 'var(--sign-white)', 3.5) +
        k.path('M20 -6 L34 0 L20 4Z', 'var(--mustard)', 3) +
        k.dot(8, -8, 3, 'var(--ink)') +
        k.path('M-20 6 Q-6 18 14 8 Q4 22 -20 20Z', 'var(--sign-eagle-feathers)', 3),
    )
    const art =
      k.line(hook, 'var(--ink)', 11) +
      k.line(hook, 'var(--sign-hanger-hook)', 5) +
      k.slab(bar, 'var(--sign-hanger)', 'var(--sign-hanger-edge)') +
      k.slab(board, face, edge) +
      k.path('M66 116 H414 V156 H66Z', 'var(--sign-wardrobe-panel)', 3.5) +
      (glyph === 'tea' ? tea : eagle)
    k.rail('M232 56 L60 96', 7)
    k.rail('M248 56 L420 96', 7)
    k.rail('M74 164 L406 164', 13, 6.8)
    return svgWrap(
      art + k.lamps() + k.title(word, 262, 151, word.length > 6 ? 46 : 52, cream) + k.sparkle(286, 22, 0.7, 1500),
      word,
    )
  },
  // Drawboard: paint-drip board, splats, a spray can poking out
  drawboard() {
    const k = kit(),
      cream = 'var(--paper)'
    const b =
      'M40 40 Q130 26 240 36 Q350 46 444 32 L448 132 H410 V158 Q410 170 400 170 Q390 170 390 158 V132 H300 V148 Q300 158 291 158 Q282 158 282 148 V132 H170 V164 Q170 176 160 176 Q150 176 150 164 V132 H84 V146 Q84 154 76 154 Q68 154 68 146 V132 H40Z'
    const can = k.offset(
      22,
      62,
      k.path('M0 18 Q0 8 10 8 H34 Q44 8 44 18 V96 Q44 104 36 104 H8 Q0 104 0 96Z', 'var(--cornflower)', 4) +
        k.path('M12 8 V-2 H32 V8', 'var(--sign-spray-nozzle)', 4) +
        k.path('M18 -2 V-10 H26 V-2', 'var(--ink)', 3) +
        k.line('M8 40 H36', 'var(--sign-white)', 4),
    )
    const art =
      k.slab(b, 'var(--coral)', 'var(--sign-coral-edge)') +
      k.dot(120, 112, 9, 'var(--mustard)') +
      k.dot(360, 58, 7, 'var(--sign-paint-splat)') +
      k.dot(410, 116, 6, 'var(--mustard)') +
      k.dot(180, 52, 5, 'var(--sign-paint-splat)') +
      k.path('M84 62 Q240 48 418 60 L416 120 Q240 112 86 122Z', 'var(--sign-paint-panel)', 4) +
      can
    k.rail('M60 42 Q150 30 240 40 Q340 50 430 38', 15, 7)
    k.rail('M100 136 L430 136', 0)
    return svgWrap(
      art +
        k.lamps() +
        k.title('Drawboard', 254, 103, 46, cream, {
          colors: [cream, 'var(--mustard-hi)', cream, 'var(--sign-paint-letter)'],
        }) +
        k.sparkle(440, 26, 0.7, 1400),
      'Drawboard',
    )
  },
  // Exit: green door-shaped board with a running hog pictogram, pointing onward
  exit() {
    const k = kit(),
      cream = 'var(--paper)'
    const b = 'M70 46 H360 L432 104 L360 162 H70 Q48 162 48 140 V68 Q48 46 70 46Z'
    const hog = k.offset(
      116,
      104,
      k.path('M-30 -34 H30 V34 H-30Z', cream, 4) +
        k.dot(-2, -16, 9, 'var(--sign-exit-hog)') +
        k.path('M-6 -6 L8 6 L-4 22 M8 6 L20 18 M-2 0 L-18 8 M0 -2 L16 -10', 'none', 5, 'var(--sign-exit-hog)') +
        k.path('M-18 -20 Q-28 -10 -20 0', 'none', 4, 'var(--sign-exit-hog)'),
    )
    const art =
      k.slab(b, 'var(--sign-exit-face)', 'var(--sign-exit-edge)') +
      k.path('M164 64 H350 L396 104 L350 144 H164Z', 'var(--sign-exit-panel)', 4) +
      hog
    k.rail('M70 54 H356 L424 104', 13, 6.8)
    k.rail('M424 104 L356 154 H70', 13, 6.8)
    return svgWrap(art + k.lamps() + k.title('Exit', 272, 126, 64, cream) + k.sparkle(80, 40, 0.7, 1300), 'Exit')
  },
}

// Stage door from the codex sign mockup.
function cx1() {
  const ink = 'var(--ink)',
    gold = 'var(--cx-gold)',
    red = 'var(--cx-red)'
  const cream = 'var(--paper)',
    butter = 'var(--mustard-hi)'
  const rust = 'var(--sign-stage-rust)',
    bronze = 'var(--sign-stage-bronze)'
  const path = (d: string, fill: string, width = 4.5, stroke = ink) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
  const line = (d: string, stroke: string, width = 3) => path(d, 'none', width, stroke)
  const offset = (x: number, y: number, art: string) => `<g transform="translate(${x} ${y})">${art}</g>`
  const slab = (d: string, face: string, edge: string) => offset(2, 7, path(d, edge)) + path(d, face)
  const dot = (x: number, y: number, r: number, color: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
  const sockets: [number, number, number][] = []
  function rail(d: string, count: number, radius = 8) {
    const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    curve.setAttribute('d', d)
    const length = curve.getTotalLength()
    for (let i = 0; i < count; i++) {
      const { x, y } = curve.getPointAtLength((length * i) / (count - 1))
      sockets.push([x, y, radius])
    }
  }
  function lamps() {
    return sockets
      .map(([x, y, r], i) =>
        offset(
          x,
          y,
          dot(0, 1, r + 2, ink) +
            dot(0, 0, r, 'var(--cx-glass)') +
            `<g class="sk-beam cx-beam" style="--when:${115 + Math.round((i * 700) / (sockets.length - 1))}ms">
            ${dot(0, 0, r, 'var(--cx-light)')}${dot(-0.7, -0.9, r * 0.7, 'var(--sign-bulb-core)')}
          </g>` +
            dot(-r * 0.32, -r * 0.36, r * 0.31, 'var(--sign-white)'),
        ),
      )
      .join('')
  }
  function sparkle(x: number, y: number, size: number, delay: number) {
    return offset(
      x,
      y,
      `<g transform="scale(${size})">
          <g class="cx-spark" style="--when:${delay}ms">
            ${path('M0 -17 Q2 -3 13 0 Q2 2 0 17 Q-2 3 -13 0 Q-2 -2 0 -17Z', 'var(--sign-white)', 2)}
          </g></g>`,
    )
  }
  // Separate baselines let the word follow the woodwork without bending the glyphs.
  function title(x: number, y: number, size: number, slope: number, rise: number, color: string) {
    const widths = [31, 37, 39, 36, 27, 20, 36, 43, 33, 36]
    const dy = [-1, 2, -6, 2, -2, 2, -2, 2, -1, 1]
    const tilt = [-5, 4, -3, 4, -4, 2, -3, 4, -4, 3]
    let left = -widths.reduce((sum, w) => sum + w + 2, 0) / 2
    const word = [...'Experience']
      .map((letter, i) => {
        const center = left + widths[i]! / 2 + 1
        left += widths[i]! + 2
        const t = center / 172
        const angle = tilt[i]! + t * rise * 0.66
        const text = `<text stroke="${ink}" stroke-width="5.5" paint-order="stroke" text-anchor="middle"`
        return offset(
          center,
          dy[i]! + rise * t * t,
          `
            <g transform="rotate(${angle} 0 -18)">
              <g class="sk-glyph cx-glyph" style="--when:${285 + i * 51}ms">
                ${text} x="2" y="5" fill="${ink}">${letter}</text>
                ${text} fill="var(--sign-letter-idle)">${letter}</text>
                ${text} class="cx-front" fill="${color}">${letter}</text>
              </g>
            </g>`,
        )
      })
      .join('')
    return offset(
      x,
      y,
      `<g transform="rotate(${slope}) scale(${size / 64})" font-family="Grandstander, sans-serif" font-weight="800" font-size="64">${word}</g>`,
    )
  }

  // A bent theatre arrow lands directly over the shop's door marker.
  const blade = 'M64 70 L445 39 Q463 38 461 55 L447 130 Q445 143 431 144 L86 163 Q71 164 70 149Z'
  const arrow =
    'M413 34 Q414 46 406 46 C286 41 133 20 78 81 L93 84 Q99 85 94 91 L35 157 Q29 162 27 153 L7 63 Q6 56 13 58 L38 67 C83 -6 240 6 409 29Z'
  const art =
    slab(blade, red, rust) +
    path('M78 77 L446 49 L432 118 L88 139Z', 'var(--sign-stage-panel)', 4) +
    line('M105 79 L422 56', 'var(--cornflower)', 4) +
    slab(arrow, gold, bronze) +
    line('M59 63 Q90 24 179 20 M191 20 L207 20 M369 33 L400 36', butter, 4) +
    path('M19 75 L35 137 L77 93 L63 98 L41 115 L34 87Z', bronze, 0) +
    line('M23 79 L36 127 L79 95', cream, 3.5)
  rail('M352 32 C222 21 104 11 59 78', 13, 7.2)
  sockets.push([48, 101, 10])
  rail('M97 151 L429 131', 14, 7.3)
  const lettering = title(265, 113, 58, -4, 0, cream)
  const glints = sparkle(97, 37, 1, 1220) + sparkle(435, 125, 0.8, 4300)
  return `<svg viewBox="0 0 480 176" width="480" height="176"
        role="img" aria-label="Experience" stroke-linejoin="round" stroke-linecap="round">
        <g class="sk-panel cx-panel">${art}${lamps()}${lettering}${glints}</g>
      </svg>`
}

export type SignKind = keyof typeof SIGN
