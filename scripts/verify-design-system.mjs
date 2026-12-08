#!/usr/bin/env node
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

// ---------------------------------------------------------------------------
// OKLCH -> sRGB -> WCAG 2.1 Relative Luminance
// ---------------------------------------------------------------------------
function parseOklch(raw) {
  const m = raw.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/)
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function oklchToLinearRgb(L, C, H) {
  const hRad = (H * Math.PI) / 180
  const a = C * Math.cos(hRad)
  const b = C * Math.sin(hRad)
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b
  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_
  const clamp = (v) => Math.max(0, Math.min(1, v))
  return [
    clamp(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

function contrastRatio(c1, c2) {
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
  const l1 = lum(oklchToLinearRgb(...c1))
  const l2 = lum(oklchToLinearRgb(...c2))
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function extractCssBlocks(css) {
  const blocks = []
  const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*@import\b[^\r\n]*;\s*$/gm, '')
  let i = 0
  while (i < cleaned.length) {
    const open = cleaned.indexOf('{', i)
    if (open === -1) break
    const selector = cleaned.slice(i, open).trim()
    let depth = 1
    let j = open + 1
    while (j < cleaned.length && depth > 0) {
      if (cleaned[j] === '{') depth++
      else if (cleaned[j] === '}') depth--
      j++
    }
    const body = cleaned.slice(open + 1, j - 1)
    blocks.push({ selector, body })
    i = j
  }
  return blocks
}

function parseVars(body) {
  const vars = {}
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    vars[m[1]] = m[2].trim()
  }
  return vars
}

function resolveColor(name, ...scopes) {
  const merged = Object.assign({}, ...scopes)
  let current = merged[name]
  for (let depth = 0; depth < 8 && current; depth++) {
    const varMatch = current.match(/^var\(\s*(--[a-z0-9-]+)\s*\)$/i)
    if (varMatch) {
      current = merged[varMatch[1]]
      continue
    }
    return parseOklch(current)
  }
  return null
}

// ---------------------------------------------------------------------------
// Run checks
// ---------------------------------------------------------------------------
const indexCss = read('src/styles/index.css')
const blocks = extractCssBlocks(indexCss)

const rootVars = {}
const hudVars = {}
const paperVars = {}
const sceneryVars = {}
const themeVars = {}

for (const { selector, body } of blocks) {
  const selectors = selector.split(',').map((s) => s.trim())
  const vars = parseVars(body)
  if (selectors.includes(':root')) Object.assign(rootVars, vars)
  if (selectors.includes("[data-surface='hud']") || selectors.includes('[data-surface="hud"]')) {
    Object.assign(hudVars, vars)
  }
  if (selectors.includes("[data-surface='paper']") || selectors.includes('[data-surface="paper"]')) {
    Object.assign(paperVars, vars)
  }
  if (selectors.includes("[data-surface='scenery']") || selectors.includes('[data-surface="scenery"]')) {
    Object.assign(sceneryVars, vars)
  }
  if (selector.startsWith('@theme')) Object.assign(themeVars, vars)
}

const failures = []
const check = (name, fn) => {
  try {
    fn()
    console.log(`PASS  ${name}`)
  } catch (err) {
    failures.push({ name, message: err.message })
    console.error(`FAIL  ${name}\n      ${err.message}`)
  }
}

// 1. Contrast checks across HUD, Paper, Scenery
check('Contrast: all semantic text pairs meet >= 4.5:1 WCAG AA', () => {
  const surfaces = [
    {
      name: 'hud',
      scopes: [rootVars, hudVars],
      pairs: [
        ['--foreground', '--background'],
        ['--card-foreground', '--card'],
        ['--popover-foreground', '--popover'],
        ['--muted-foreground', '--background'],
        ['--muted-foreground', '--card'],
        ['--primary-foreground', '--primary'],
        ['--secondary-foreground', '--secondary'],
        ['--tertiary-foreground', '--tertiary'],
        ['--accent-foreground', '--accent'],
        ['--destructive-foreground', '--destructive'],
        ['--destructive-foreground', '--destructive-hover'],
        ['--destructive-foreground', '--destructive-pressed'],
        ['--destructive-text', '--popover'],
      ],
    },
    {
      name: 'paper',
      scopes: [rootVars, hudVars, paperVars],
      pairs: [
        ['--foreground', '--background'],
        ['--card-foreground', '--card'],
        ['--muted-foreground', '--background'],
        ['--accent-foreground', '--accent'],
        ['--destructive-foreground', '--destructive'],
        ['--destructive-foreground', '--destructive-hover'],
        ['--destructive-foreground', '--destructive-pressed'],
        ['--destructive-text', '--popover'],
        ['--destructive', '--card'],
      ],
    },
    {
      name: 'scenery',
      scopes: [rootVars, hudVars, sceneryVars],
      pairs: [
        ['--foreground', '--background'],
        ['--card-foreground', '--card'],
        ['--muted-foreground', '--background'],
        ['--accent-foreground', '--accent'],
        ['--destructive-foreground', '--destructive'],
        ['--destructive-foreground', '--destructive-hover'],
        ['--destructive-foreground', '--destructive-pressed'],
        ['--destructive-text', '--popover'],
        ['--destructive', '--card'],
      ],
    },
  ]

  for (const surface of surfaces) {
    for (const [fg, bg] of surface.pairs) {
      const fgColor = resolveColor(fg, ...surface.scopes)
      const bgColor = resolveColor(bg, ...surface.scopes)
      assert.ok(fgColor, `[${surface.name}] Could not resolve ${fg}`)
      assert.ok(bgColor, `[${surface.name}] Could not resolve ${bg}`)
      const ratio = contrastRatio(fgColor, bgColor)
      assert.ok(
        ratio >= 4.5,
        `[${surface.name}] ${fg} on ${bg} contrast is ${ratio.toFixed(2)}:1 (expected >= 4.50:1)`,
      )
    }
  }
})

// 2. Surface reset contract
check('Surfaces: [data-surface="hud"] resets all Paper/Scenery overrides', () => {
  const overriddenByLightSurfaces = new Set([...Object.keys(paperVars), ...Object.keys(sceneryVars)])
  assert.ok(overriddenByLightSurfaces.size > 0, 'Expected paper/scenery surface overrides')
  for (const token of overriddenByLightSurfaces) {
    assert.ok(token in hudVars, `Token ${token} is overridden in paper/scenery but missing from [data-surface='hud']`)
  }
})

// 3. Scoped overlay surface attributes
check('Overlays: ui overlay primitives declare explicit data-surface', () => {
  for (const file of [
    'src/components/ui/card.tsx',
    'src/components/ui/dialog.tsx',
    'src/components/ui/popover.tsx',
    'src/components/ui/dropdown-menu.tsx',
    'src/components/ui/tooltip.tsx',
  ]) {
    const content = read(file)
    assert.match(content, /data-surface=/, `${file} is missing explicit data-surface attribute`)
  }
})

// 4. Typography role contract
check('Typography: --font-sans is Space Grotesk, display/heading is Grandstander, body sets font-sans', () => {
  assert.match(themeVars['--font-sans'] ?? '', /Space Grotesk/, `--font-sans was "${themeVars['--font-sans']}"`)
  assert.match(themeVars['--font-display'] ?? '', /Grandstander/, `--font-display was "${themeVars['--font-display']}"`)
  assert.match(themeVars['--font-heading'] ?? '', /Grandstander/, `--font-heading was "${themeVars['--font-heading']}"`)
  const rootTsx = read('src/routes/__root.tsx')
  assert.match(rootTsx, /<body[\s\S]*?font-sans/, 'src/routes/__root.tsx <body> must include font-sans')
})

// 5. Layer boundary enforcement
check('Layer boundary: src/components/ui/ has zero game-ui, audio, hotkey, convex, or route imports', () => {
  const uiDir = path.join(ROOT, 'src/components/ui')
  const files = fs.readdirSync(uiDir).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
  const forbidden = [
    /from\s+['"][^'"]*game-ui/,
    /from\s+['"]@\/audio/,
    /from\s+['"]@tanstack\/solid-hotkeys/,
    /from\s+['"]convex/,
    /from\s+['"][^'"]*GlobalStateContext/,
    /from\s+['"][^'"]*FloatingContext/,
    /from\s+['"]@\/routes\//,
  ]
  for (const file of files) {
    const content = fs.readFileSync(path.join(uiDir, file), 'utf8')
    for (const pattern of forbidden) {
      assert.doesNotMatch(content, pattern, `src/components/ui/${file} violates layer boundary (${pattern})`)
    }
  }
})

// 6. Reduced motion & transition hygiene
check('Motion: reduced-motion media queries exist and ui/ avoids transition-all', () => {
  for (const file of ['src/styles/index.css', 'src/styles/animations.css', 'src/styles/view-transitions.css']) {
    assert.match(read(file), /prefers-reduced-motion:\s*reduce/, `${file} missing prefers-reduced-motion guard`)
  }
  const uiDir = path.join(ROOT, 'src/components/ui')
  const files = fs.readdirSync(uiDir).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
  for (const file of files) {
    const content = fs.readFileSync(path.join(uiDir, file), 'utf8')
    assert.doesNotMatch(content, /\btransition-all\b/, `src/components/ui/${file} uses transition-all`)
  }
})

if (failures.length > 0) {
  console.error(`\n${failures.length} design system check(s) failed.`)
  process.exit(1)
}
console.log('\nAll Prehog design system checks passed.')
