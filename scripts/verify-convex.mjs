#!/usr/bin/env node
// Executable Convex rules replacing repeated prose in guidelines/skills/.cursorrules.
// Hard errors apply globally; legacy patterns (.collect, v.any, missing args on 0-arg handlers) are ratcheted
// so no new file or function can regress while existing code stays green.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const CONVEX_DIR = path.join(ROOT, 'convex')

const LEGACY_COLLECT = {
  'convex/activeCall.ts': 1,
  'convex/chatMembers.ts': 1,
  'convex/chats.ts': 2,
  'convex/gameState.ts': 1,
  'convex/presence.ts': 2,
  'convex/users.ts': 7,
  'convex/model/calls.ts': 8,
  'convex/model/chats.ts': 3,
  'convex/model/floatingPanels.ts': 3,
  'convex/model/users.ts': 2,
}

const LEGACY_V_ANY = {
  'convex/activeCall.ts': 2,
  'convex/clerk.ts': 2,
  'convex/schema.ts': 2,
}

const LEGACY_MISSING_ARGS = {
  'convex/activeCall.ts': 20,
  'convex/gameState.ts': 9,
  'convex/heartbeats.ts': 1,
  'convex/presence.ts': 2,
  'convex/users.ts': 3,
}

const LEGACY_MISSING_RETURNS = {
  'convex/activeCall.ts': 25,
  'convex/callParticipants.ts': 2,
  'convex/calls.ts': 2,
  'convex/chatMembers.ts': 2,
  'convex/chats.ts': 9,
  'convex/clerk.ts': 4,
  'convex/floatingPanels.ts': 6,
  'convex/gameState.ts': 24,
  'convex/heartbeats.ts': 1,
  'convex/layoutPublishing.ts': 8,
  'convex/layoutUpload.ts': 1,
  'convex/layoutUploads.ts': 4,
  'convex/presence.ts': 2,
  'convex/users.ts': 8,
}

const walk = (dir) => {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '_generated') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) out.push(full)
  }
  return out
}

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const findExportedHandlers = (src) => {
  const handlers = []
  const re =
    /export\s+const\s+(\w+)\s*=\s*(internalQuery|internalMutation|internalAction|query|mutation|action|httpAction)\s*\(\s*\{/g
  for (const m of src.matchAll(re)) {
    const start = m.index + m[0].length - 1
    let depth = 0
    let end = start
    for (let i = start; i < src.length; i++) {
      if (src[i] === '{') depth++
      else if (src[i] === '}') {
        depth--
        if (depth === 0) {
          end = i + 1
          break
        }
      }
    }
    handlers.push({ name: m[1], kind: m[2], body: src.slice(start, end) })
  }
  return handlers
}

const files = walk(CONVEX_DIR).map((abs) => ({
  rel: path.relative(ROOT, abs).split(path.sep).join('/'),
  raw: fs.readFileSync(abs, 'utf8'),
}))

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

check('Convex: no process.env reads outside config files', () => {
  for (const { rel, raw } of files) {
    if (rel === 'convex/auth.config.ts' || rel === 'convex/convex.config.ts') continue
    const code = stripComments(raw)
    assert.doesNotMatch(
      code,
      /\bprocess\.env\b/,
      `${rel} reads process.env (declare typed env in convex/convex.config.ts and import env from ./_generated/server)`,
    )
  }
})

check('Convex: "use node" files do not export queries or mutations', () => {
  for (const { rel, raw } of files) {
    const code = stripComments(raw)
    if (!/^\s*['"]use node['"];?/m.test(code)) continue
    for (const h of findExportedHandlers(code)) {
      assert.ok(
        h.kind !== 'query' && h.kind !== 'internalQuery' && h.kind !== 'mutation' && h.kind !== 'internalMutation',
        `${rel} has "use node" and exports ${h.kind} "${h.name}" (move queries/mutations out of Node files)`,
      )
    }
  }
})

check('Convex: queries avoid wall-clock Date.now() and actions avoid ctx.db', () => {
  for (const { rel, raw } of files) {
    const code = stripComments(raw)
    for (const h of findExportedHandlers(code)) {
      if (h.kind === 'query' || h.kind === 'internalQuery') {
        assert.doesNotMatch(
          h.body,
          /\bDate\.now\s*\(/,
          `${rel} ${h.kind} "${h.name}" calls Date.now() (pass time as an arg or materialize state)`,
        )
      }
      if (h.kind === 'action' || h.kind === 'internalAction' || h.kind === 'httpAction') {
        assert.doesNotMatch(
          h.body,
          /\bctx\.db\b/,
          `${rel} ${h.kind} "${h.name}" accesses ctx.db (use ctx.runQuery / ctx.runMutation)`,
        )
      }
    }
  }
})

check('Convex: no new unbounded .collect() calls (ratchet)', () => {
  for (const { rel, raw } of files) {
    const count = (stripComments(raw).match(/\.collect\s*\(\)/g) ?? []).length
    const max = LEGACY_COLLECT[rel] ?? 0
    assert.ok(
      count <= max,
      `${rel} has ${count} .collect() call(s), max allowed ${max} (use .take(n), .unique(), paginate, or async iteration)`,
    )
  }
})

check('Convex: no new v.any() validators (ratchet)', () => {
  for (const { rel, raw } of files) {
    const count = (stripComments(raw).match(/\bv\.any\s*\(\)/g) ?? []).length
    const max = LEGACY_V_ANY[rel] ?? 0
    assert.ok(count <= max, `${rel} has ${count} v.any() validator(s), max allowed ${max}`)
  }
})

check('Convex: every new exported function declares args validator (ratchet)', () => {
  for (const { rel, raw } of files) {
    const missing = findExportedHandlers(stripComments(raw)).filter(
      (h) => h.kind !== 'httpAction' && !/\bargs\s*:/.test(h.body),
    )
    const max = LEGACY_MISSING_ARGS[rel] ?? 0
    assert.ok(
      missing.length <= max,
      `${rel} has ${missing.length} handler(s) missing args: [${missing.map((h) => h.name).join(', ')}], max allowed ${max}`,
    )
  }
})

check('Convex: every new exported function declares returns validator (ratchet)', () => {
  for (const { rel, raw } of files) {
    const missing = findExportedHandlers(stripComments(raw)).filter(
      (h) => h.kind !== 'httpAction' && !/\breturns\s*:/.test(h.body),
    )
    const max = LEGACY_MISSING_RETURNS[rel] ?? 0
    assert.ok(
      missing.length <= max,
      `${rel} has ${missing.length} handler(s) missing returns: [${missing.map((h) => h.name).join(', ')}], max allowed ${max}`,
    )
  }
})

if (failures.length > 0) {
  console.error(`\n${failures.length} Convex rule check(s) failed.`)
  process.exit(1)
}
console.log('\nAll Prehog Convex rule checks passed.')
