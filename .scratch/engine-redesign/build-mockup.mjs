// Builds mockup.html: real theme tokens, Geist, lucide icons, real textures, real scene capture.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const d = new URL('.', import.meta.url).pathname
const r = new URL('../../', import.meta.url).pathname
const req = createRequire(r + 'engine/package.json')
const lucide = await import(req.resolve('lucide'))
const svg = node => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${node.map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`
const names = ['X','Monitor','Tablet','Smartphone','Star','Undo2','Redo2','RotateCcw','ExternalLink','Copy','ChevronDown','ChevronRight','Search','Download','Check','TriangleAlert','History','GripVertical','LogOut','Loader','Upload','Layers','Info','Play','Pencil']
const icons = Object.fromEntries(names.map(k => { if (!lucide[k]) throw new Error(k); return [k, svg(lucide[k])] }))
const uri = (f, t = 'image/png') => `data:${t};base64,` + readFileSync(f).toString('base64')
const dir = r + 'src/routes/_authed/tour/-assets/'
const files = readdirSync(dir).filter(n => /^(Wood|Brick|Stone|Plaster|Tile|Dirt)_\d+-(128x128|256x256)\.png$/.test(n))
const tex = files.map(n => ({ name: n.replace('.png', ''), src: uri(dir + n) }))
writeFileSync(d + 'mockup.html', readFileSync(d + 'mockup.template.html', 'utf8')
  .replace('/*THEME*/', readFileSync(r + 'engine/src/styles/theme.css', 'utf8'))
  .replace('FONTURL', uri(r + 'engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', 'font/woff2'))
  .replace('SCENEURL', uri(d + 'scene.jpg', 'image/jpeg'))
  .replace('/*DATA*/', 'const ICONS=' + JSON.stringify(icons) + ';const TEX=' + JSON.stringify(tex) + ';'))
console.log('ok', tex.length, 'textures')
