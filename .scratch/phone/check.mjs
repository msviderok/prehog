// All checks at once, in parts. Only prints what failed. node check.mjs
import { spawn } from 'node:child_process'
const here = new URL('.', import.meta.url).pathname
const parts = [['verify.mjs'], ...[0, 1].map((i) => ['bar.mjs', i, 2]), ...[0, 1, 2].map((i) => ['crawl.mjs', i, 3])]
const start = Date.now()
const results = await Promise.all(parts.map((args) => new Promise((done) => {
  let text = ''
  const child = spawn(process.execPath, args.map(String), { cwd: here })
  child.stdout.on('data', (d) => (text += d)); child.stderr.on('data', (d) => (text += d))
  child.on('close', (code) => { const lines = text.trim().split('\n'); console.log(`${args.join(' ')}: ${lines.at(-1)} (${Math.round((Date.now() - start) / 1000)} s)`); for (const line of lines.slice(0, -1)) if (!line.startsWith('ok')) console.log('   ' + line); done(code) })
})))
process.exit(results.some(Boolean) ? 1 : 0)
