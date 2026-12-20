// Each drawing describes a clockwise (or counterclockwise) run of sockets.
// The chase, letter lift and two curtain-call flashes share the same clock.
for (const [id, label] of [['cx1', 'Stage door'], ['cx2', 'Work case'], ['cx3', 'Wings']]) {
  const scope = `.sign[data-sv="${id}"]`
  SIGNS.push({
    id, label, author: 'codex',
    css: `
      ${scope} {
        --cx-gold: oklch(.67 .112 65);
        --cx-red: oklch(.55 .143 22);
        --cx-glass: oklch(.73 .04 70);
        --cx-light: oklch(.974 .124 99);
      }
      .lit ${scope} {
        --cx-gold: var(--mustard);
        --cx-red: var(--coral);
      }
      ${scope} .cx-panel, ${scope} .cx-glyph, ${scope} .cx-spark {
        transform-box: fill-box; transform-origin: center; scale: 1; translate: 0;
      }
      ${scope} .cx-beam, ${scope} .cx-front, ${scope} .cx-spark { opacity: 0; }
      .lit ${scope} .cx-beam, .lit ${scope} .cx-front, .lit ${scope} .cx-spark { opacity: 1; }
      @media (prefers-reduced-motion: no-preference) {
        .lit ${scope} .cx-beam {
          animation: ${id}-switch 85ms var(--ease-out) var(--when) backwards,
                     ${id}-flash 380ms linear 880ms;
        }
        .lit ${scope} .cx-panel { animation: ${id}-pop 290ms var(--ease-out) 895ms; }
        .lit ${scope} .cx-glyph { animation: ${id}-lift 270ms var(--ease-out) var(--when); }
        .lit ${scope} .cx-front { animation: ${id}-switch 95ms var(--ease-out) var(--when) backwards; }
        .lit ${scope} .cx-spark { animation: ${id}-wink 6400ms linear var(--when) infinite backwards; }
      }
      @keyframes ${id}-switch { from { opacity: 0; } to { opacity: 1; } }
      @keyframes ${id}-flash {
        0%, 45%, 100% { opacity: 1; }
        12%, 26%, 63%, 77% { opacity: 0; }
      }
      @keyframes ${id}-pop {
        22% { scale: 1.018 .935; }
        55% { scale: .983 1.055; }
        82% { scale: 1.006 .988; }
      }
      @keyframes ${id}-lift {
        34% { scale: 1.1 1.16; translate: 0 -4px; }
        68% { scale: 1.035 .965; translate: 0 1px; }
      }
      @keyframes ${id}-wink {
        0%, 7%, 100% { opacity: 0; scale: .94; }
        2.6% { opacity: 1; scale: 1.17; }
        4% { opacity: 1; scale: 1; }
      }
    `,
    mount(el) {
      const ink = 'var(--ink)', gold = 'var(--cx-gold)', red = 'var(--cx-red)'
      const cream = 'var(--paper)', butter = 'var(--mustard-hi)'
      const rust = 'oklch(.43 .133 27)', bronze = 'oklch(.53 .118 53)'
      const path = (d, fill, width = 4.5, stroke = ink) =>
        `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
      const line = (d, stroke, width = 3) => path(d, 'none', width, stroke)
      const offset = (x, y, art) => `<g transform="translate(${x} ${y})">${art}</g>`
      const slab = (d, face, edge) => offset(2, 7, path(d, edge)) + path(d, face)
      const pair = art => art + `<g transform="translate(480 0) scale(-1 1)">${art}</g>`
      const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
      const sockets = []
      function rail(d, count, radius = 8) {
        const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        curve.setAttribute('d', d)
        const length = curve.getTotalLength()
        for (let i = 0; i < count; i++) {
          const {x, y} = curve.getPointAtLength(length * i / (count - 1))
          sockets.push([x, y, radius])
        }
      }
      function lamps() {
        return sockets.map(([x, y, r], i) => offset(x, y,
          dot(0, 1, r + 2, ink) + dot(0, 0, r, 'var(--cx-glass)') +
          `<g class="cx-beam" style="--when:${115 + Math.round(i * 700 / (sockets.length - 1))}ms">
            ${dot(0, 0, r, 'var(--cx-light)')}${dot(-.7, -.9, r * .7, 'oklch(.995 .045 101)')}
          </g>` + dot(-r * .32, -r * .36, r * .31, 'white')
        )).join('')
      }
      function sparkle(x, y, size, delay) {
        return offset(x, y, `<g transform="scale(${size})">
          <g class="cx-spark" style="--when:${delay}ms">
            ${path('M0 -17 Q2 -3 13 0 Q2 2 0 17 Q-2 3 -13 0 Q-2 -2 0 -17Z', 'white', 2)}
          </g></g>`)
      }
      // Separate baselines let the word follow the woodwork without bending the glyphs.
      function title(x, y, size, slope, rise, color) {
        const widths = [31, 37, 39, 36, 27, 20, 36, 43, 33, 36]
        const dy = [-1, 2, -6, 2, -2, 2, -2, 2, -1, 1]
        const tilt = [-5, 4, -3, 4, -4, 2, -3, 4, -4, 3]
        let left = -widths.reduce((sum, w) => sum + w + 2, 0) / 2
        const word = [...'Experience'].map((letter, i) => {
          const center = left + widths[i] / 2 + 1
          left += widths[i] + 2
          const t = center / 172
          const angle = tilt[i] + t * rise * .66
          const text = `<text stroke="${ink}" stroke-width="5.5" paint-order="stroke" text-anchor="middle"`
          return offset(center, dy[i] + rise * t * t, `
            <g transform="rotate(${angle} 0 -18)">
              <g class="cx-glyph" style="--when:${285 + i * 51}ms">
                ${text} x="2" y="5" fill="${ink}">${letter}</text>
                ${text} fill="oklch(.78 .034 78)">${letter}</text>
                ${text} class="cx-front" fill="${color}">${letter}</text>
              </g>
            </g>`)
        }).join('')
        return offset(x, y, `<g transform="rotate(${slope}) scale(${size / 64})" font-family="Grandstander, sans-serif" font-weight="800" font-size="64">${word}</g>`)
      }

      let art, lettering, glints
      if (id === 'cx1') {
        // A bent theatre arrow lands directly over the shop's door marker.
        const blade = 'M64 70 L445 39 Q463 38 461 55 L447 130 Q445 143 431 144 L86 163 Q71 164 70 149Z'
        const arrow = 'M413 34 Q414 46 406 46 C286 41 133 20 78 81 L93 84 Q99 85 94 91 L35 157 Q29 162 27 153 L7 63 Q6 56 13 58 L38 67 C83 -6 240 6 409 29Z'
        art = slab(blade, red, rust) +
          path('M78 77 L446 49 L432 118 L88 139Z', 'oklch(.31 .071 227)', 4) +
          line('M105 79 L422 56', 'var(--cornflower)', 4) +
          slab(arrow, gold, bronze) +
          line('M59 63 Q90 24 179 20 M191 20 L207 20 M369 33 L400 36', butter, 4) +
          path('M19 75 L35 137 L77 93 L63 98 L41 115 L34 87Z', bronze, 0) +
          line('M23 79 L36 127 L79 95', cream, 3.5)
        rail('M352 32 C222 21 104 11 59 78', 13, 7.2)
        sockets.push([48, 101, 10])
        rail('M97 151 L429 131', 14, 7.3)
        lettering = title(265, 113, 58, -4, 0, cream)
        glints = sparkle(97, 37, 1, 1220) + sparkle(435, 125, .8, 4300)
      } else if (id === 'cx2') {
        // Leather case, brass hardware and loose pages from the work history.
        const shell = 'M22 66 Q20 41 46 41 Q229 37 436 42 Q457 42 457 65 L460 141 Q460 163 438 163 Q251 166 45 163 Q20 163 21 142Z'
        const clasp = path('M76 40 L106 40 L106 66 Q92 75 76 66Z', bronze, 4) +
          path('M74 48 L108 48 L107 67 Q91 73 75 67Z', gold, 3.5) +
          line('M80 53 L100 53', butter, 3) +
          line('M91 59 L91 63', ink, 5)
        art = path('M153 47 L161 23 Q164 11 179 10 Q245 5 303 10 Q316 11 319 23 L326 46 L304 46 L300 29 Q239 24 181 29 L176 46Z', rust) +
          line('M178 17 Q234 12 287 16', red, 4) +
          pair(path('M149 44 L151 34 Q164 30 182 34 L182 44Z', gold, 4)) +
          path('M52 53 L59 19 L126 31 L123 54Z', 'var(--paper-2)', 4) +
          path('M74 54 L66 28 L136 15 L143 49Z', cream, 4) +
          line('M79 34 L100 30 M108 29 L124 26', 'var(--cornflower)', 3) +
          slab(shell, 'oklch(.51 .127 39)', 'oklch(.325 .081 31)') +
          path('M26 69 Q23 46 46 46 L432 46 Q454 46 453 69Z', bronze, 0) +
          path('M48 81 Q48 65 65 65 L414 65 Q432 65 432 81 L432 125 Q432 141 416 141 L64 141 Q48 141 48 125Z', 'oklch(.325 .088 21)', 4) +
          `<g stroke-dasharray="6 7">${line('M62 83 Q62 73 73 73 H407 Q420 73 420 84 V120 Q420 133 408 133 H74 Q60 133 60 121Z', bronze, 2.5)}</g>` +
          pair(clasp + path('M21 129 Q55 129 57 164 L40 163 Q20 163 21 144Z', gold, 4) +
            dot(36, 149, 4, ink) + dot(35, 148, 2.3, butter))
        sockets.push([39, 111, 8], [39, 84, 8], [51, 55, 9])
        rail('M125 53 Q239 50 355 53', 10, 7.7)
        sockets.push([429, 55, 9], [441, 84, 8], [441, 111, 8])
        rail('M405 152 Q240 155 75 152', 14, 7.5)
        lettering = title(239, 119, 60, 0, 0, 'oklch(.943 .125 93)')
        glints = sparkle(108, 46, .92, 1150) + sparkle(404, 146, .85, 4210)
      } else {
        // Folded pennant with hand-inked flight feathers and twin bowed bulb rails.
        const tail = 'M66 81 L110 114 L97 167 L36 164 L45 144 L9 151 L36 106Z'
        const wing = 'M106 85 C63 77 35 41 13 15 Q5 8 6 26 Q6 56 25 70 Q4 65 16 89 Q22 101 39 107 Q22 108 37 124 Q52 139 88 132Z'
        const ribbon = 'M55 53 Q236 -15 425 53 L410 162 Q238 113 70 162Z'
        art = pair(path(tail, red) +
          path('M70 162 L97 167 L112 135Z', rust, 4) +
          path(wing, cream) +
          path('M15 42 Q34 77 79 88 L86 129 Q52 138 35 111 L63 112 Q32 104 19 82 Q50 99 66 96 Q28 78 15 42Z', 'oklch(.85 .052 240)', 0) +
          line('M24 69 Q35 79 49 83 M37 106 L53 109', ink, 4)) +
          slab(ribbon, red, rust) +
          path('M60 75 Q239 10 420 75 L413 140 Q239 92 67 140Z', rust, 3.5) +
          line('M78 78 Q238 24 402 78', red, 3)
        rail('M72 59 Q240 -2 408 59', 15, 7.7)
        sockets.push([407, 102, 8.5])
        rail('M397 147 Q238 104 83 147', 14, 7.5)
        sockets.push([73, 102, 8.5])
        lettering = title(239, 97, 56, 0, 26, cream)
        glints = sparkle(135, 35, .9, 1270) + sparkle(365, 139, .8, 4570)
      }
      el.innerHTML = `<svg viewBox="0 0 480 176" width="480" height="176"
        role="img" aria-label="Experience" stroke-linejoin="round" stroke-linecap="round">
        <g class="cx-panel">${art}${lamps()}${lettering}${glints}</g>
      </svg>`
    },
  })
}
