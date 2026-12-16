// Builds mockup.html from mockup.template.html with real theme, Geist, lucide icons, textures and scene.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const d = new URL('.', import.meta.url).pathname
const r = new URL('../../', import.meta.url).pathname
const req = createRequire(r + 'engine/package.json')
const lucide = await import(req.resolve('lucide'))
const svg = node => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${node.map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`
const icons = Object.fromEntries(['Box','X','Monitor','Tablet','Smartphone','Blocks','MousePointerClick','Star','Info','Undo2','RotateCcw','Upload','ArrowLeft','History','CircleAlert','Images'].map(k => [k, svg(lucide[k])]))
const uri = (f, t = 'image/png') => `data:${t};base64,` + readFileSync(f).toString('base64')
const tex = 'Brick_17-128x128 Brick_18-128x128 Brick_19-128x128 Brick_20-128x128 Stone_01-128x128 Stone_02-128x128 Stone_07-128x128 Plaster_07-128x128 Plaster_08-128x128 Tile_05-128x128 Tile_06-128x128 Tile_13-128x128 Stone_15-128x128 Stone_16-128x128 Wood_01-256x256 Wood_04-256x256 Wood_07-256x256 Wood_10-256x256 Wood_12-256x256 Wood_13-256x256 Wood_16-256x256'.split(' ')
  .map(n => ({ name: n, src: uri(r + 'src/routes/_authed/tour/-assets/' + n + '.png') }))
writeFileSync(d + 'mockup.html', readFileSync(d + 'mockup.template.html', 'utf8')
  .replace('/*THEME*/', readFileSync(r + 'engine/src/styles/theme.css', 'utf8'))
  .replace('FONTURL', uri(r + 'engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', 'font/woff2'))
  .replace('SCENEURL', uri(d + 'before-1440-open.png'))
  .replace('/*DATA*/', 'const ICONS=' + JSON.stringify(icons) + ';const TEX=' + JSON.stringify(tex) + ';'))
console.log('ok')
