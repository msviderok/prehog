#!/usr/bin/env node
// Every check this repo has, side by side. One line per check when green, full output of whatever failed.
//   pnpm gate            formatting of changed files, lint, types, tests, design system
//   pnpm gate --build    and the production build
import { spawn, spawnSync } from 'node:child_process'
import { globSync } from 'node:fs'

function git(...args) {
  const { status, stdout, stderr, error } = spawnSync('git', args, { encoding: 'utf8' })
  if (error) throw error
  if (status !== 0) throw new Error(`git ${args.join(' ')} failed: ${stderr.trim()}`)
  return stdout
}
const list = (out) => out.split('\0').filter(Boolean)

// Only what this branch touches: older files are not all formatted, and that is not this change's fault.
const base = git('merge-base', 'HEAD', 'origin/main').trim()
const changed = [
  ...list(git('diff', '--name-only', '-z', '--diff-filter=d', base)),
  ...list(git('ls-files', '-z', '--others', '--exclude-standard')),
]
  .filter((file) => /\.(?:[cm]?[jt]sx?|css|json|md|html|ya?ml)$/.test(file))
  .map((file) => `./${file}`) // A leading ! is an exclusion pattern to the formatter.

// Match the Vitest exclusions. Bare `node --test` would discover unrelated suites.
const engineTests = globSync(['engine/**/*.test.mjs', 'engine-bridge/**/*.test.mjs'], {
  exclude: ['**/node_modules/**'],
})
if (!engineTests.length) throw new Error('No engine tests found')

const checks = {
  format: changed.length ? ['vp', 'fmt', '--check', '--no-error-on-unmatched-pattern', ...changed] : null,
  'lint + types': ['vp', 'check', '--no-fmt'],
  'engine types': ['pnpm', '--dir', 'engine', 'run', 'check'],
  tests: ['vp', 'test', 'run'],
  // These use `node:test`, which Vitest can't run.
  'engine tests': ['node', '--test', ...engineTests],
  'design system': ['node', 'scripts/verify-design-system.mjs'],
  'convex rules': ['node', 'scripts/verify-convex.mjs'],
  'engine design system': ['pnpm', '--dir', 'engine', 'run', 'verify:ds'],
  ...(process.argv.includes('--build') && { build: ['vp', 'build'] }),
}

const seconds = (since) => `${((performance.now() - since) / 1000).toFixed(1)}s`

function run([command, ...args]) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (output += chunk))
    child.on('error', (error) => resolve({ ok: false, output: error.message }))
    child.on('close', (code) => resolve({ ok: code === 0, output }))
  })
}

const start = performance.now()
const failed = []
await Promise.all(
  Object.entries(checks).map(async ([name, command]) => {
    if (!command) return console.log(`ok    ${name} (nothing changed)`)
    const { ok, output } = await run(command)
    console.log(`${ok ? 'ok   ' : 'FAIL '} ${name} ${seconds(start)}`)
    if (!ok) failed.push({ name, output })
  }),
)
for (const { name, output } of failed) console.log(`\n--- ${name}\n${output.trim()}`)
if (failed.some(({ name }) => name === 'format')) console.log('\nFix the formatting with: vp fmt <the files above>')
console.log(failed.length ? `\n${failed.length} failed, ${seconds(start)}` : `\nAll green, ${seconds(start)}`)
process.exitCode = failed.length ? 1 : 0
