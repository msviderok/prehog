// Gemini marquee-sign variants: gm1 (Googie arrow), gm2 (Grand theatre), gm3 (Fairground ribbon)

SIGNS.push({
  id: 'gm1',
  label: 'Googie arrow',
  author: 'gemini',
  css: `
.sign[data-sv="gm1"] {
  --gm-body: var(--coral);
  --gm-body-d: oklch(0.50 0.14 22);
  --gm-accent: var(--mustard);
  --gm-accent-lit: var(--mustard-hi);
  --gm-plate: oklch(0.24 0.045 28);
  --gm-plate-rim: oklch(0.34 0.06 28);
  --gm-let-off: oklch(0.70 0.03 72);
  --gm-let-on: var(--paper);
  --gm-bulb-off: oklch(0.66 0.035 72);
  --gm-bulb-on: oklch(0.97 0.14 96);
}
.sign[data-sv="gm1"][data-pal="coral"] {
  --gm-body: var(--mustard);
  --gm-body-d: oklch(0.58 0.12 70);
  --gm-accent: var(--coral);
  --gm-accent-lit: oklch(0.78 0.16 22);
  --gm-plate: oklch(0.25 0.05 245);
  --gm-plate-rim: oklch(0.36 0.07 245);
}
.sign[data-sv="gm1"] .gm-stage {
  position: absolute;
  inset: 0;
  transform-origin: 55% 75%;
}
.lit .sign[data-sv="gm1"] .gm-stage {
  animation: gm1-squash 380ms var(--spring) 960ms both;
}
.sign[data-sv="gm1"] svg.gm-svg {
  position: absolute;
  inset: 0;
  overflow: visible;
}
.sign[data-sv="gm1"] .gm-extr {
  fill: var(--gm-body-d);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm1"] .gm-outer {
  fill: var(--gm-body);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm1"] .gm-chevron {
  fill: var(--gm-accent);
  stroke: var(--ink);
  stroke-width: 3.5;
  stroke-linejoin: round;
  transition: fill 160ms ease;
}
.lit .sign[data-sv="gm1"] .gm-chevron {
  fill: var(--gm-accent-lit);
}
.sign[data-sv="gm1"] .gm-plate {
  fill: var(--gm-plate);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
}
.sign[data-sv="gm1"] .gm-plate-trim {
  fill: none;
  stroke: var(--gm-plate-rim);
  stroke-width: 4;
  stroke-linejoin: round;
}
.sign[data-sv="gm1"] .gm-strut {
  fill: var(--gm-body-d);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
}
.sign[data-sv="gm1"] .gm-crest {
  fill: var(--gm-accent);
  stroke: var(--ink);
  stroke-width: 4.5;
  stroke-linejoin: round;
  transform-box: fill-box;
  transform-origin: center;
  transition: fill 160ms ease;
}
.lit .sign[data-sv="gm1"] .gm-crest {
  fill: var(--gm-accent-lit);
  animation: gm1-crest-pop 460ms var(--spring) 820ms both;
}
.sign[data-sv="gm1"] .gm-crest-dot {
  fill: var(--gm-bulb-off);
  stroke: var(--ink);
  stroke-width: 3;
  transition: fill 140ms ease;
}
.lit .sign[data-sv="gm1"] .gm-crest-dot {
  fill: var(--gm-bulb-on);
}
.sign[data-sv="gm1"] .gm-rays {
  opacity: 0;
  transform: scale(0.78);
  transform-box: fill-box;
  transform-origin: left center;
  transition: opacity 160ms ease, transform 220ms var(--ease-out);
}
.sign[data-sv="gm1"] .gm-rays path {
  fill: var(--gm-bulb-on);
  stroke: var(--ink);
  stroke-width: 3.5;
  stroke-linejoin: round;
}
.lit .sign[data-sv="gm1"] .gm-rays {
  opacity: 1;
  transform: scale(1);
  animation: gm1-rays-pop 420ms var(--spring) 900ms both;
}
.sign[data-sv="gm1"] .gm-bulbs {
  position: absolute;
  inset: 0;
  isolation: isolate;
}
.sign[data-sv="gm1"] .gm-bulb {
  position: absolute;
  width: 15px;
  height: 15px;
  margin: -7.5px 0 0 -7.5px;
  border-radius: 50%;
  background: var(--gm-bulb-off);
  border: 2.5px solid var(--ink);
}
.sign[data-sv="gm1"] .gm-bulb::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: oklch(1 0 0 / .8);
}
.sign[data-sv="gm1"] .gm-bulb.tw::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 28px;
  margin: -14px 0 0 -14px;
  background: white;
  clip-path: polygon(50% 0, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 42%);
  transform: scale(0);
  z-index: 2;
}
.lit .sign[data-sv="gm1"] .gm-bulb {
  background: var(--gm-bulb-on);
  animation:
    gm1-bulb-on 1ms steps(1) var(--d) backwards,
    gm1-tada 440ms steps(1) 900ms both,
    gm1-shimmer 4.8s ease-in-out calc(1550ms + var(--i) * 55ms) infinite;
}
.lit .sign[data-sv="gm1"] .gm-bulb.tw::before {
  animation: gm1-twinkle 3.2s ease-out calc(1650ms + var(--tw) * 1ms) infinite;
}
.sign[data-sv="gm1"] .gm-word {
  position: absolute;
  left: 52px;
  top: 72px;
  width: 318px;
  height: 66px;
  display: flex;
  align-items: center;
  justify-content: center;
  font: 800 44px/1 Grandstander, sans-serif;
  letter-spacing: 0.02em;
  transform: rotate(-1.2deg);
}
.sign[data-sv="gm1"] .gm-lt {
  position: relative;
  display: inline-block;
  color: var(--gm-let-off);
  -webkit-text-stroke: 4px var(--ink);
  paint-order: stroke fill;
  text-shadow: 1px 1px 0 var(--ink), 2px 2px 0 var(--ink), 3px 3px 0 var(--ink), 4px 4px 0 var(--ink), 5px 5px 0 var(--ink);
  translate: 0 calc(var(--y) * 1px);
  rotate: calc(var(--r) * 1deg);
  transition: color 120ms ease;
}
.lit .sign[data-sv="gm1"] .gm-lt {
  color: var(--gm-let-on);
  transition-delay: calc(var(--i) * 42ms + 340ms);
  animation: gm1-lt-pop 340ms var(--spring) calc(var(--i) * 42ms + 340ms) both;
}
@keyframes gm1-squash {
  0% { transform: scale(1); }
  28% { transform: scale(1.05, 0.94) translateX(4px); }
  62% { transform: scale(0.98, 1.03) translateX(-1px); }
  100% { transform: scale(1); }
}
@keyframes gm1-crest-pop {
  0% { transform: scale(1) rotate(0deg); }
  40% { transform: scale(1.22) rotate(10deg); }
  100% { transform: scale(1) rotate(0deg); }
}
@keyframes gm1-rays-pop {
  0% { opacity: 0; transform: scale(0.65); }
  45% { opacity: 1; transform: scale(1.14); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes gm1-bulb-on {
  from { background: var(--gm-bulb-off); }
  to { background: var(--gm-bulb-on); }
}
@keyframes gm1-tada {
  0% { background: var(--gm-bulb-on); }
  25% { background: var(--gm-bulb-off); }
  50% { background: var(--gm-bulb-on); }
  75% { background: var(--gm-bulb-off); }
  100% { background: var(--gm-bulb-on); }
}
@keyframes gm1-shimmer {
  0%, 88%, 100% { background: var(--gm-bulb-on); }
  94% { background: oklch(0.88 0.1 88); }
}
@keyframes gm1-twinkle {
  0%, 74%, 100% { transform: scale(0) rotate(0deg); }
  84% { transform: scale(1) rotate(45deg); }
  92% { transform: scale(0.35) rotate(72deg); }
}
@keyframes gm1-lt-pop {
  0% { scale: 1; }
  40% { scale: 1.22; }
  100% { scale: 1; }
}
`,
  mount(el) {
    const NS = 'http://www.w3.org/2000/svg'
    const mk = (tag, attrs) => {
      const n = document.createElementNS(NS, tag)
      for (const k in attrs) n.setAttribute(k, attrs[k])
      return n
    }

    const stage = document.createElement('div')
    stage.className = 'gm-stage'

    // Outer Googie arrow silhouette with notched tail feathers & bold arrowhead
    const arrowD =
      'M20,54 L356,48 Q366,48 366,38 L366,32 Q366,24 375,29 L464,99 Q471,104 464,110 L375,167 Q366,172 366,163 L366,158 Q366,150 356,151 L20,157 Q11,157 16,148 L36,110 Q39,105 36,100 L16,63 Q11,54 20,54 Z'

    // Inner dark letter plate
    const plateD =
      'M58,72 L364,67 Q372,67 372,75 L372,131 Q372,139 364,139 L58,142 Q50,142 52,134 L60,108 Q62,104 60,100 L52,80 Q50,72 58,72 Z'

    // Subtle inner rim highlight inside plate
    const rimD =
      'M62,76 L360,72 Q366,72 366,78 L366,127 Q366,133 360,133 L62,136 Q57,136 58,131 L65,108 Q67,104 65,100 L58,82 Q57,76 62,76 Z'

    // Arrowhead accent chevron inside tip
    const headChevronD =
      'M386,62 L441,104 L386,142 L386,122 L414,104 L386,82 Z'

    // Tail accent stripe
    const tailStripeD =
      'M26,71 L43,105 L26,140 L37,140 L54,105 L37,71 Z'

    // Top Googie boomerang-diamond crest
    const crestD =
      'M214,3 Q221,23 253,26 Q221,29 214,49 Q207,29 175,26 Q207,23 214,3 Z'

    const svg = mk('svg', { class: 'gm-svg', viewBox: '0 0 480 176', width: '480', height: '176' })

    // Support struts for top crest
    svg.append(mk('rect', { class: 'gm-strut', x: '205', y: '34', width: '18', height: '24', rx: '4' }))

    // 3D extrusion + main arrow body
    svg.append(mk('path', { class: 'gm-extr', d: arrowD, transform: 'translate(0 8)' }))
    svg.append(mk('path', { class: 'gm-outer', d: arrowD }))

    // Tail stripe & arrowhead chevron
    svg.append(mk('path', { class: 'gm-chevron', d: tailStripeD }))
    svg.append(mk('path', { class: 'gm-chevron', d: headChevronD }))

    // Inner letter plate
    svg.append(mk('path', { class: 'gm-plate', d: plateD }))
    svg.append(mk('path', { class: 'gm-plate-trim', d: rimD }))

    // Top atomic 4-point crest + hard ink offset shadow
    svg.append(mk('path', { class: 'gm-extr', d: crestD, transform: 'translate(0 4)' }))
    svg.append(mk('path', { class: 'gm-crest', d: crestD }))
    svg.append(mk('circle', { class: 'gm-crest-dot', cx: '214', cy: '26', r: '7' }))

    // Flat cartoon light-burst wedges at arrowhead tip & crest (no blur!)
    const rays = mk('g', { class: 'gm-rays' })
    rays.append(mk('path', { d: 'M468,78 L484,65 L488,73 L472,84 Z' }))
    rays.append(mk('path', { d: 'M474,100 L495,98 L495,108 L474,108 Z' }))
    rays.append(mk('path', { d: 'M468,125 L488,132 L484,140 L465,131 Z' }))
    rays.append(mk('path', { d: 'M170,18 L153,10 L157,3 L175,13 Z' }))
    rays.append(mk('path', { d: 'M258,18 L275,10 L271,3 L253,13 Z' }))
    svg.append(rays)

    // Bulbs: dual directional chase from tail along top & bottom rails into the arrowhead tip!
    const topPts = []
    const botPts = []
    const railN = 11
    for (let i = 0; i < railN; i++) {
      const t = i / (railN - 1)
      topPts.push([56 + t * 302, 62 - t * 5])
      botPts.push([56 + t * 302, 149 - t * 5])
    }
    const tipUpper = [[378, 43], [404, 63], [430, 83]]
    const tipLower = [[378, 155], [404, 139], [430, 122]]
    const nose = [455, 104]

    const bulbData = []
    const steps = railN + tipUpper.length // 15 steps to converge at nose
    for (let i = 0; i < railN; i++) {
      bulbData.push({ x: topPts[i][0], y: topPts[i][1], step: i, tw: i === 0 || i === 5 })
      bulbData.push({ x: botPts[i][0], y: botPts[i][1], step: i, tw: i === 3 || i === 10 })
    }
    for (let i = 0; i < tipUpper.length; i++) {
      bulbData.push({ x: tipUpper[i][0], y: tipUpper[i][1], step: railN + i, tw: i === 0 })
      bulbData.push({ x: tipLower[i][0], y: tipLower[i][1], step: railN + i, tw: i === 0 })
    }
    bulbData.push({ x: nose[0], y: nose[1], step: steps, tw: true })

    const bulbsEl = document.createElement('div')
    bulbsEl.className = 'gm-bulbs'
    bulbsEl.innerHTML = bulbData
      .map((b, idx) => {
        const delay = Math.round(120 + (b.step / steps) * 680)
        const tw = (idx * 419) % 2400
        return `<i class="gm-bulb${b.tw ? ' tw' : ''}" style="left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;--i:${b.step};--d:${delay}ms;--tw:${tw}"></i>`
      })
      .join('')

    const wordEl = document.createElement('div')
    wordEl.className = 'gm-word'
    const bounce = [[-3, -4], [2, 3], [-2, -2], [3, 3], [-1, -3], [2, 2], [-3, -3], [1, 3], [-2, -4], [2, 3]]
    wordEl.innerHTML = [...'Experience']
      .map((ch, i) => `<span class="gm-lt" style="--i:${i};--y:${bounce[i][0]};--r:${bounce[i][1]}">${ch}</span>`)
      .join('')

    stage.append(svg, bulbsEl, wordEl)
    el.append(stage)
  },
})

SIGNS.push({
  id: 'gm2',
  label: 'Grand theatre',
  author: 'gemini',
  css: `
.sign[data-sv="gm2"] {
  --gm-frame: var(--mustard);
  --gm-frame-d: oklch(0.58 0.12 70);
  --gm-trim: oklch(0.42 0.14 22);
  --gm-trim-d: oklch(0.30 0.10 22);
  --gm-ray-a: oklch(0.70 0.11 72);
  --gm-ray-b: oklch(0.56 0.11 22);
  --gm-ray-a-on: var(--mustard-hi);
  --gm-ray-b-on: var(--coral);
  --gm-glass-off: oklch(0.76 0.026 80);
  --gm-glass-on: oklch(0.985 0.02 92);
  --gm-track-off: oklch(0.67 0.025 80);
  --gm-track-on: oklch(0.86 0.03 82);
  --gm-let-off: oklch(0.38 0.06 20);
  --gm-let-on: oklch(0.53 0.19 22);
  --gm-bulb-off: oklch(0.67 0.035 78);
  --gm-bulb-on: oklch(0.97 0.14 96);
}
.sign[data-sv="gm2"][data-pal="coral"] {
  --gm-frame: var(--coral);
  --gm-frame-d: oklch(0.50 0.13 22);
  --gm-trim: oklch(0.32 0.08 250);
  --gm-trim-d: oklch(0.22 0.06 250);
  --gm-ray-b-on: var(--paper);
  --gm-let-on: oklch(0.38 0.11 252);
}
.sign[data-sv="gm2"] .gm-stage {
  position: absolute;
  inset: 0;
  transform-origin: 50% 100%;
}
.lit .sign[data-sv="gm2"] .gm-stage {
  animation: gm2-squash 400ms var(--spring) 960ms both;
}
.sign[data-sv="gm2"] svg.gm-svg {
  position: absolute;
  inset: 0;
  overflow: visible;
}
.sign[data-sv="gm2"] .gm-extr {
  fill: var(--gm-trim-d);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm2"] .gm-wing {
  fill: var(--gm-trim);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm2"] .gm-frame {
  fill: var(--gm-frame);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm2"] .gm-frame-d {
  fill: var(--gm-frame-d);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
}
.sign[data-sv="gm2"] .gm-sunburst {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}
.lit .sign[data-sv="gm2"] .gm-sunburst {
  animation: gm2-crown-pop 460ms var(--spring) 840ms both;
}
.sign[data-sv="gm2"] .gm-ray-a {
  fill: var(--gm-ray-a);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
  transition: fill 160ms ease;
}
.sign[data-sv="gm2"] .gm-ray-b {
  fill: var(--gm-ray-b);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
  transition: fill 160ms ease;
}
.lit .sign[data-sv="gm2"] .gm-ray-a {
  fill: var(--gm-ray-a-on);
}
.lit .sign[data-sv="gm2"] .gm-ray-b {
  fill: var(--gm-ray-b-on);
}
.sign[data-sv="gm2"] .gm-gem {
  fill: var(--gm-bulb-off);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
  transition: fill 140ms ease;
}
.lit .sign[data-sv="gm2"] .gm-gem {
  fill: var(--gm-bulb-on);
}
.sign[data-sv="gm2"] .gm-glass {
  fill: var(--gm-glass-off);
  stroke: var(--ink);
  stroke-width: 4.5;
  stroke-linejoin: round;
  transition: fill 180ms ease;
}
.lit .sign[data-sv="gm2"] .gm-glass {
  fill: var(--gm-glass-on);
  transition-delay: 280ms;
}
.sign[data-sv="gm2"] .gm-track {
  stroke: var(--gm-track-off);
  stroke-width: 2;
  transition: stroke 180ms ease;
}
.lit .sign[data-sv="gm2"] .gm-track {
  stroke: var(--gm-track-on);
  transition-delay: 280ms;
}
.sign[data-sv="gm2"] .gm-sheen {
  fill: white;
  opacity: 0;
  transition: opacity 180ms ease;
}
.lit .sign[data-sv="gm2"] .gm-sheen {
  opacity: 0.7;
  transition-delay: 300ms;
}
.sign[data-sv="gm2"] .gm-bulbs {
  position: absolute;
  inset: 0;
  isolation: isolate;
}
.sign[data-sv="gm2"] .gm-bulb {
  position: absolute;
  width: 15px;
  height: 15px;
  margin: -7.5px 0 0 -7.5px;
  border-radius: 50%;
  background: var(--gm-bulb-off);
  border: 2.5px solid var(--ink);
}
.sign[data-sv="gm2"] .gm-bulb::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: oklch(1 0 0 / .82);
}
.sign[data-sv="gm2"] .gm-bulb.tw::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 28px;
  margin: -14px 0 0 -14px;
  background: white;
  clip-path: polygon(50% 0, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 42%);
  transform: scale(0);
  z-index: 2;
}
.lit .sign[data-sv="gm2"] .gm-bulb {
  background: var(--gm-bulb-on);
  animation:
    gm2-bulb-on 1ms steps(1) var(--d) backwards,
    gm2-tada 440ms steps(1) 900ms both,
    gm2-shimmer 5s ease-in-out calc(1550ms + var(--i) * 55ms) infinite;
}
.lit .sign[data-sv="gm2"] .gm-bulb.tw::before {
  animation: gm2-twinkle 3.4s ease-out calc(1700ms + var(--tw) * 1ms) infinite;
}
.sign[data-sv="gm2"] .gm-word {
  position: absolute;
  left: 66px;
  top: 67px;
  width: 348px;
  height: 82px;
  display: flex;
  align-items: center;
  justify-content: center;
  font: 800 48px/1 Grandstander, sans-serif;
  letter-spacing: 0.02em;
}
.sign[data-sv="gm2"] .gm-lt {
  position: relative;
  display: inline-block;
  color: var(--gm-let-off);
  -webkit-text-stroke: 3.5px var(--ink);
  paint-order: stroke fill;
  text-shadow: 1px 1px 0 var(--ink), 2px 2px 0 var(--ink), 3px 3px 0 var(--ink), 4px 4px 0 var(--ink);
  translate: 0 calc(var(--y) * 1px);
  rotate: calc(var(--r) * 1deg);
  transition: color 140ms ease;
}
.lit .sign[data-sv="gm2"] .gm-lt {
  color: var(--gm-let-on);
  transition-delay: calc(var(--i) * 40ms + 360ms);
  animation: gm2-lt-pop 340ms var(--spring) calc(var(--i) * 40ms + 360ms) both;
}
@keyframes gm2-squash {
  0% { transform: scale(1); }
  28% { transform: scale(1.05, 0.93); }
  62% { transform: scale(0.98, 1.03); }
  100% { transform: scale(1); }
}
@keyframes gm2-crown-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.12, 1.16); }
  100% { transform: scale(1); }
}
@keyframes gm2-bulb-on {
  from { background: var(--gm-bulb-off); }
  to { background: var(--gm-bulb-on); }
}
@keyframes gm2-tada {
  0% { background: var(--gm-bulb-on); }
  25% { background: var(--gm-bulb-off); }
  50% { background: var(--gm-bulb-on); }
  75% { background: var(--gm-bulb-off); }
  100% { background: var(--gm-bulb-on); }
}
@keyframes gm2-shimmer {
  0%, 88%, 100% { background: var(--gm-bulb-on); }
  94% { background: oklch(0.89 0.09 88); }
}
@keyframes gm2-twinkle {
  0%, 74%, 100% { transform: scale(0) rotate(0deg); }
  84% { transform: scale(1) rotate(45deg); }
  92% { transform: scale(0.35) rotate(72deg); }
}
@keyframes gm2-lt-pop {
  0% { scale: 1; }
  40% { scale: 1.2; }
  100% { scale: 1; }
}
`,
  mount(el) {
    const NS = 'http://www.w3.org/2000/svg'
    const mk = (tag, attrs) => {
      const n = document.createElementNS(NS, tag)
      for (const k in attrs) n.setAttribute(k, attrs[k])
      return n
    }

    const stage = document.createElement('div')
    stage.className = 'gm-stage'

    const svg = mk('svg', { class: 'gm-svg', viewBox: '0 0 480 176', width: '480', height: '176' })

    // Clip path for flat diagonal sheen stripes inside the milk-glass letterboard
    const defs = mk('defs', {})
    const glassD =
      'M76,68 L404,68 L414,78 L414,136 L404,146 L76,146 L66,136 L66,78 Z'
    const cp = mk('clipPath', { id: 'gm2-glass-clip' })
    cp.append(mk('path', { d: glassD }))
    defs.append(cp)
    svg.append(defs)

    // Stepped Art-Deco sunburst crown (7 flat fan wedges)
    const sunburst = mk('g', { class: 'gm-sunburst' })
    const cx = 240, cy = 52
    const fanCount = 7
    const startA = -Math.PI + 0.14
    const endA = -0.14
    const stepA = (endA - startA) / fanCount
    for (let i = 0; i < fanCount; i++) {
      const a1 = startA + i * stepA
      const a2 = a1 + stepA
      const r = i === 3 ? 50 : (i === 2 || i === 4 ? 45 : (i === 1 || i === 5 ? 39 : 33))
      const x1 = cx + Math.cos(a1) * r
      const y1 = cy + Math.sin(a1) * r
      const x2 = cx + Math.cos(a2) * r
      const y2 = cy + Math.sin(a2) * r
      const xm = cx + Math.cos((a1 + a2) / 2) * (r + 5)
      const ym = cy + Math.sin((a1 + a2) / 2) * (r + 5)
      sunburst.append(
        mk('path', {
          class: i % 2 === 0 ? 'gm-ray-a' : 'gm-ray-b',
          d: `M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} L${xm.toFixed(1)},${ym.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} Z`,
        }),
      )
    }
    svg.append(sunburst)

    // Outer stepped theatre wings (crimson/burgundy backing) + 3D extrusion
    const wingsD =
      'M16,66 L48,66 L48,50 L432,50 L432,66 L464,66 Q470,66 470,72 L470,148 Q470,154 464,154 L432,154 L432,165 L48,165 L48,154 L16,154 Q10,154 10,148 L10,72 Q10,66 16,66 Z'
    svg.append(mk('path', { class: 'gm-extr', d: wingsD, transform: 'translate(0 8)' }))
    svg.append(mk('path', { class: 'gm-wing', d: wingsD }))

    // Main golden Art-Deco center marquee cabinet
    const cabinetD =
      'M52,54 Q52,48 58,48 L178,48 L192,38 L288,38 L302,48 L422,48 Q428,48 428,54 L428,158 Q428,164 422,164 L318,164 L308,171 L172,171 L162,164 L58,164 Q52,164 52,158 Z'
    svg.append(mk('path', { class: 'gm-frame-d', d: cabinetD, transform: 'translate(0 5)' }))
    svg.append(mk('path', { class: 'gm-frame', d: cabinetD }))

    // Decorative Art-Deco diamond centerpiece at crown base
    svg.append(mk('path', { class: 'gm-gem', d: 'M240,26 L256,42 L240,56 L224,42 Z' }))

    // Backlit milk-glass letterboard
    svg.append(mk('path', { class: 'gm-glass', d: glassD }))

    // Flat crisp sheen bands (clipped inside milk-glass, zero blur)
    const sheenG = mk('g', { 'clip-path': 'url(#gm2-glass-clip)' })
    sheenG.append(mk('path', { class: 'gm-sheen', d: 'M116,66 L154,66 L124,148 L86,148 Z' }))
    sheenG.append(mk('path', { class: 'gm-sheen', d: 'M168,66 L184,66 L154,148 L138,148 Z' }))
    svg.append(sheenG)

    // Cinema marquee horizontal letter tracks
    for (const ty of [86, 107, 128]) {
      svg.append(mk('line', { class: 'gm-track', x1: '74', y1: String(ty), x2: '406', y2: String(ty) }))
    }

    // Re-stroke glass border cleanly over tracks
    svg.append(mk('path', { d: glassD, fill: 'none', stroke: 'var(--ink)', 'stroke-width': '4.5', 'stroke-linejoin': 'round' }))

    // Symmetric dual-cascade bulbs from crown center out to side wings and meeting at bottom center
    const halfPath = [
      // top shoulder going outward (cleanly centered inside golden frame rail)
      [204, 56], [174, 57], [144, 57], [114, 57], [84, 57], [58, 59],
      // vertical Broadway side wing column!
      [30, 78], [30, 100], [30, 122], [30, 144],
      // bottom rail coming back to center
      [62, 155], [94, 155], [126, 155], [158, 155], [186, 160], [213, 160],
    ]
    const bulbs = [{ x: 240, y: 42, step: 0, tw: true }]
    const maxStep = halfPath.length + 1
    for (let i = 0; i < halfPath.length; i++) {
      const [lx, y] = halfPath[i]
      const rx = 480 - lx
      const isTw = i === 5 || i === 6
      bulbs.push({ x: lx, y, step: i + 1, tw: isTw })
      bulbs.push({ x: rx, y, step: i + 1, tw: isTw })
    }
    bulbs.push({ x: 240, y: 160, step: maxStep, tw: true })

    const bulbsEl = document.createElement('div')
    bulbsEl.className = 'gm-bulbs'
    bulbsEl.innerHTML = bulbs
      .map((b, idx) => {
        const delay = Math.round(120 + (b.step / maxStep) * 680)
        const tw = (idx * 389) % 2400
        return `<i class="gm-bulb${b.tw ? ' tw' : ''}" style="left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;--i:${b.step};--d:${delay}ms;--tw:${tw}"></i>`
      })
      .join('')

    const wordEl = document.createElement('div')
    wordEl.className = 'gm-word'
    const bounce = [[-2, -3], [2, 2], [-2, -2], [2, 3], [-1, -2], [2, 2], [-3, -3], [1, 2], [-2, -3], [2, 3]]
    wordEl.innerHTML = [...'Experience']
      .map((ch, i) => `<span class="gm-lt" style="--i:${i};--y:${bounce[i][0]};--r:${bounce[i][1]}">${ch}</span>`)
      .join('')

    stage.append(svg, bulbsEl, wordEl)
    el.append(stage)
  },
})

SIGNS.push({
  id: 'gm3',
  label: 'Fairground ribbon',
  author: 'gemini',
  css: `
.sign[data-sv="gm3"] {
  --gm-ribbon: var(--coral);
  --gm-ribbon-fold: oklch(0.42 0.12 22);
  --gm-frame: var(--mustard);
  --gm-frame-d: oklch(0.58 0.12 70);
  --gm-field-off: oklch(0.28 0.065 190);
  --gm-field-on: oklch(0.36 0.095 186);
  --gm-pin-off: oklch(0.45 0.06 186);
  --gm-pin-on: oklch(0.76 0.12 184);
  --gm-tent-a: oklch(0.55 0.09 22);
  --gm-tent-b: oklch(0.76 0.02 82);
  --gm-tent-a-on: var(--coral);
  --gm-tent-b-on: var(--paper);
  --gm-let-off: oklch(0.72 0.025 95);
  --gm-let-on: oklch(0.96 0.09 92);
  --gm-bulb-off: oklch(0.67 0.035 80);
  --gm-bulb-on: oklch(0.98 0.14 96);
}
.sign[data-sv="gm3"][data-pal="coral"] {
  --gm-ribbon: var(--mustard);
  --gm-ribbon-fold: oklch(0.50 0.11 68);
  --gm-frame: var(--coral);
  --gm-frame-d: oklch(0.50 0.13 22);
  --gm-field-off: oklch(0.26 0.05 265);
  --gm-field-on: oklch(0.32 0.08 265);
  --gm-pin-on: var(--mustard-hi);
}
.sign[data-sv="gm3"] .gm-stage {
  position: absolute;
  inset: 0;
  transform-origin: 50% 90%;
}
.lit .sign[data-sv="gm3"] .gm-stage {
  animation: gm3-squash 400ms var(--spring) 960ms both;
}
.sign[data-sv="gm3"] svg.gm-svg {
  position: absolute;
  inset: 0;
  overflow: visible;
}
.sign[data-sv="gm3"] .gm-tail {
  fill: var(--gm-ribbon);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm3"] .gm-fold {
  fill: var(--gm-ribbon-fold);
  stroke: var(--ink);
  stroke-width: 4.5;
  stroke-linejoin: round;
}
.sign[data-sv="gm3"] .gm-extr {
  fill: var(--gm-frame-d);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm3"] .gm-arch {
  fill: var(--gm-frame);
  stroke: var(--ink);
  stroke-width: 5;
  stroke-linejoin: round;
}
.sign[data-sv="gm3"] .gm-field {
  fill: var(--gm-field-off);
  stroke: var(--ink);
  stroke-width: 4;
  stroke-linejoin: round;
  transition: fill 180ms ease;
}
.lit .sign[data-sv="gm3"] .gm-field {
  fill: var(--gm-field-on);
}
.sign[data-sv="gm3"] .gm-pinstripe {
  fill: none;
  stroke: var(--gm-pin-off);
  stroke-width: 3;
  stroke-dasharray: 8 6;
  stroke-linecap: round;
  transition: stroke 180ms ease;
}
.lit .sign[data-sv="gm3"] .gm-pinstripe {
  stroke: var(--gm-pin-on);
}
.sign[data-sv="gm3"] .gm-tent {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}
.lit .sign[data-sv="gm3"] .gm-tent {
  animation: gm3-tent-pop 460ms var(--spring) 840ms both;
}
.sign[data-sv="gm3"] .gm-tent-a {
  fill: var(--gm-tent-a);
  stroke: var(--ink);
  stroke-width: 3.5;
  stroke-linejoin: round;
  transition: fill 160ms ease;
}
.sign[data-sv="gm3"] .gm-tent-b {
  fill: var(--gm-tent-b);
  stroke: var(--ink);
  stroke-width: 3.5;
  stroke-linejoin: round;
  transition: fill 160ms ease;
}
.lit .sign[data-sv="gm3"] .gm-tent-a {
  fill: var(--gm-tent-a-on);
}
.lit .sign[data-sv="gm3"] .gm-tent-b {
  fill: var(--gm-tent-b-on);
}
.sign[data-sv="gm3"] .gm-rosette {
  fill: var(--gm-ribbon);
  stroke: var(--ink);
  stroke-width: 4.5;
}
.sign[data-sv="gm3"] .gm-sparks {
  opacity: 0;
  transform: scale(0.75);
  transform-box: fill-box;
  transform-origin: center;
  transition: opacity 160ms ease, transform 200ms var(--ease-out);
}
.sign[data-sv="gm3"] .gm-sparks path {
  fill: var(--gm-bulb-on);
  stroke: var(--ink);
  stroke-width: 3;
  stroke-linejoin: round;
}
.lit .sign[data-sv="gm3"] .gm-sparks {
  opacity: 1;
  transform: scale(1);
  animation: gm3-sparks-pop 440ms var(--spring) 900ms both;
}
.sign[data-sv="gm3"] .gm-bulbs {
  position: absolute;
  inset: 0;
  isolation: isolate;
}
.sign[data-sv="gm3"] .gm-bulb {
  position: absolute;
  width: 15px;
  height: 15px;
  margin: -7.5px 0 0 -7.5px;
  border-radius: 50%;
  background: var(--gm-bulb-off);
  border: 2.5px solid var(--ink);
}
.sign[data-sv="gm3"] .gm-bulb.big {
  width: 20px;
  height: 20px;
  margin: -10px 0 0 -10px;
  border-width: 3px;
}
.sign[data-sv="gm3"] .gm-bulb::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: oklch(1 0 0 / .82);
}
.sign[data-sv="gm3"] .gm-bulb.big::after {
  left: 3px;
  top: 3px;
  width: 6px;
  height: 6px;
}
.sign[data-sv="gm3"] .gm-bulb.tw::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 30px;
  height: 30px;
  margin: -15px 0 0 -15px;
  background: white;
  clip-path: polygon(50% 0, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 42%);
  transform: scale(0);
  z-index: 2;
}
.lit .sign[data-sv="gm3"] .gm-bulb {
  background: var(--gm-bulb-on);
  animation:
    gm3-bulb-on 1ms steps(1) var(--d) backwards,
    gm3-tada 440ms steps(1) 900ms both,
    gm3-shimmer 4.8s ease-in-out calc(1550ms + var(--i) * 55ms) infinite;
}
.lit .sign[data-sv="gm3"] .gm-bulb.tw::before {
  animation: gm3-twinkle 3.2s ease-out calc(1680ms + var(--tw) * 1ms) infinite;
}
.sign[data-sv="gm3"] .gm-word {
  position: absolute;
  left: 62px;
  top: 66px;
  width: 356px;
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  font: 800 46px/1 Grandstander, sans-serif;
  letter-spacing: 0.02em;
}
.sign[data-sv="gm3"] .gm-lt {
  position: relative;
  display: inline-block;
  color: var(--gm-let-off);
  -webkit-text-stroke: 4px var(--ink);
  paint-order: stroke fill;
  text-shadow: 1px 1px 0 var(--ink), 2px 2px 0 var(--ink), 3px 3px 0 var(--ink), 4px 4px 0 var(--ink), 5px 5px 0 var(--ink);
  translate: 0 calc(var(--y) * 1px);
  rotate: calc(var(--r) * 1deg);
  transition: color 130ms ease;
}
.lit .sign[data-sv="gm3"] .gm-lt {
  color: var(--gm-let-on);
  transition-delay: calc(var(--i) * 42ms + 340ms);
  animation: gm3-lt-pop 340ms var(--spring) calc(var(--i) * 42ms + 340ms) both;
}
@keyframes gm3-squash {
  0% { transform: scale(1); }
  28% { transform: scale(1.06, 0.93); }
  62% { transform: scale(0.97, 1.04); }
  100% { transform: scale(1); }
}
@keyframes gm3-tent-pop {
  0% { transform: scale(1); }
  38% { transform: scale(1.09, 1.14); }
  100% { transform: scale(1); }
}
@keyframes gm3-sparks-pop {
  0% { opacity: 0; transform: scale(0.6); }
  45% { opacity: 1; transform: scale(1.15); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes gm3-bulb-on {
  from { background: var(--gm-bulb-off); }
  to { background: var(--gm-bulb-on); }
}
@keyframes gm3-tada {
  0% { background: var(--gm-bulb-on); }
  25% { background: var(--gm-bulb-off); }
  50% { background: var(--gm-bulb-on); }
  75% { background: var(--gm-bulb-off); }
  100% { background: var(--gm-bulb-on); }
}
@keyframes gm3-shimmer {
  0%, 88%, 100% { background: var(--gm-bulb-on); }
  94% { background: oklch(0.89 0.1 88); }
}
@keyframes gm3-twinkle {
  0%, 74%, 100% { transform: scale(0) rotate(0deg); }
  84% { transform: scale(1) rotate(45deg); }
  92% { transform: scale(0.35) rotate(72deg); }
}
@keyframes gm3-lt-pop {
  0% { scale: 1; }
  40% { scale: 1.22; }
  100% { scale: 1; }
}
`,
  mount(el) {
    const NS = 'http://www.w3.org/2000/svg'
    const mk = (tag, attrs) => {
      const n = document.createElementNS(NS, tag)
      for (const k in attrs) n.setAttribute(k, attrs[k])
      return n
    }

    const stage = document.createElement('div')
    stage.className = 'gm-stage'

    const svg = mk('svg', { class: 'gm-svg', viewBox: '0 0 480 176', width: '480', height: '176' })

    // Folded 3D swallowtail ribbon tails (behind main arched banner)
    const leftTailD = 'M72,82 L10,88 L29,120 L6,154 L76,148 Z'
    const rightTailD = 'M408,82 L470,88 L451,120 L474,154 L404,148 Z'
    svg.append(mk('path', { class: 'gm-tail', d: leftTailD, transform: 'translate(0 5)', style: 'fill:var(--gm-ribbon-fold)' }))
    svg.append(mk('path', { class: 'gm-tail', d: rightTailD, transform: 'translate(0 5)', style: 'fill:var(--gm-ribbon-fold)' }))
    svg.append(mk('path', { class: 'gm-tail', d: leftTailD }))
    svg.append(mk('path', { class: 'gm-tail', d: rightTailD }))
    // Dark triangular ribbon folds tucked cleanly behind the banner bottom corners
    svg.append(mk('path', { class: 'gm-fold', d: 'M50,152 L78,146 L78,160 Z' }))
    svg.append(mk('path', { class: 'gm-fold', d: 'M430,152 L402,146 L402,160 Z' }))

    // Striped big-top canopy crest on top center (clipped to dome for zero gaps!)
    const defs = mk('defs', {})
    const domeD = 'M152,58 Q168,14 240,14 Q312,14 328,58 Z'
    const domeClip = mk('clipPath', { id: 'gm3-dome-clip' })
    domeClip.append(mk('path', { d: domeD }))
    defs.append(domeClip)
    svg.append(defs)

    const tentG = mk('g', { class: 'gm-tent' })
    const stripeClipG = mk('g', { 'clip-path': 'url(#gm3-dome-clip)' })
    const xs = [150, 182, 211, 240, 269, 298, 330]
    for (let i = 0; i < xs.length - 1; i++) {
      stripeClipG.append(
        mk('path', {
          class: i % 2 === 0 ? 'gm-tent-a' : 'gm-tent-b',
          d: `M${xs[i]},10 L${xs[i + 1]},10 L${xs[i + 1]},60 L${xs[i]},60 Z`,
        }),
      )
    }
    tentG.append(stripeClipG)
    // Outer ink contour around big-top dome
    tentG.append(
      mk('path', {
        d: domeD,
        fill: 'none',
        stroke: 'var(--ink)',
        'stroke-width': '4.5',
        'stroke-linejoin': 'round',
      }),
    )
    svg.append(tentG)

    // Flat comic sparkle ticks flanking the big-top crest
    const sparks = mk('g', { class: 'gm-sparks' })
    sparks.append(mk('path', { d: 'M140,26 L122,19 L126,12 L144,21 Z' }))
    sparks.append(mk('path', { d: 'M135,41 L117,40 L118,33 L136,35 Z' }))
    sparks.append(mk('path', { d: 'M340,26 L358,19 L354,12 L336,21 Z' }))
    sparks.append(mk('path', { d: 'M345,41 L363,40 L362,33 L344,35 Z' }))
    svg.append(sparks)

    // Main arched carnival marquee banner + 3D extrusion
    const archOuterD =
      'M52,66 Q240,34 428,66 Q436,68 436,76 L436,150 Q436,158 428,157 Q240,126 52,157 Q44,158 44,150 L44,76 Q44,68 52,66 Z'
    const archInnerD =
      'M72,82 Q240,56 408,82 L408,136 Q240,111 72,136 Z'
    const archPinD =
      'M78,88 Q240,63 402,88 L402,130 Q240,106 78,130 Z'

    svg.append(mk('path', { class: 'gm-extr', d: archOuterD, transform: 'translate(0 8)' }))
    svg.append(mk('path', { class: 'gm-arch', d: archOuterD }))
    svg.append(mk('path', { class: 'gm-field', d: archInnerD }))
    svg.append(mk('path', { class: 'gm-pinstripe', d: archPinD }))

    // Side carnival rosettes anchoring the ribbon ends
    svg.append(mk('circle', { class: 'gm-rosette', cx: '58', cy: '112', r: '18' }))
    svg.append(mk('circle', { class: 'gm-rosette', cx: '422', cy: '112', r: '18' }))

    // Helper for quadratic Bezier point at t
    const qPt = (p0, p1, p2, t) => {
      const m = 1 - t
      return [
        m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0],
        m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1],
      ]
    }

    // Bulbs: carnival left-to-right wave across curved top & bottom arch rails + rosettes + big-top apex
    const bulbList = []
    bulbList.push({ x: 58, y: 112, step: 0, big: true, tw: true })
    const archN = 12
    for (let i = 0; i < archN; i++) {
      const t = (i + 0.5) / archN
      const [tx, ty] = qPt([62, 71], [240, 44], [418, 71], t)
      const [bx, by] = qPt([62, 148], [240, 121], [418, 148], t)
      bulbList.push({ x: tx, y: ty, step: i + 1, tw: i === 2 || i === 9 })
      bulbList.push({ x: bx, y: by, step: i + 1, tw: i === 5 })
    }
    bulbList.push({ x: 422, y: 112, step: archN + 1, big: true, tw: true })
    // Big-top apex finial bulb
    bulbList.push({ x: 240, y: 14, step: Math.round(archN / 2) + 1, big: true, tw: true })

    const maxStep = archN + 1
    const bulbsEl = document.createElement('div')
    bulbsEl.className = 'gm-bulbs'
    bulbsEl.innerHTML = bulbList
      .map((b, idx) => {
        const delay = Math.round(120 + (b.step / maxStep) * 680)
        const tw = (idx * 353) % 2400
        return `<i class="gm-bulb${b.big ? ' big' : ''}${b.tw ? ' tw' : ''}" style="left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;--i:${b.step};--d:${delay}ms;--tw:${tw}"></i>`
      })
      .join('')

    // Arched + bouncy letters following the carnival curve
    const wordEl = document.createElement('div')
    wordEl.className = 'gm-word'
    const chars = [...'Experience']
    const bounce = [[-1, -5], [2, -2], [-2, -3], [2, 1], [-1, -2], [1, 2], [-2, -1], [2, 3], [-1, 2], [1, 5]]
    wordEl.innerHTML = chars
      .map((ch, i) => {
        const u = (i / (chars.length - 1)) * 2 - 1 // -1 .. +1
        const archY = Math.round(u * u * 10 - 6) // gentle rainbow arch matching the banner
        const y = archY + bounce[i][0]
        const r = Math.round(u * 4) + bounce[i][1]
        return `<span class="gm-lt" style="--i:${i};--y:${y};--r:${r}">${ch}</span>`
      })
      .join('')

    stage.append(svg, bulbsEl, wordEl)
    el.append(stage)
  },
})
