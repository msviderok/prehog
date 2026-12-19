import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { layouts, perspective } from './layout-seed'

const args = process.argv.slice(2)
const reset = args.length === 1 && args[0] === '--reset-dev'
if (args.length && !reset) throw new Error('Usage: seed-layouts.ts [--reset-dev]')

const configured = parseEnv(readFileSync('.env.local', 'utf8')).CONVEX_DEPLOYMENT
const deployment = process.env.CONVEX_DEPLOYMENT ?? configured
if (!deployment || !/^dev:[a-z0-9-]+$/.test(deployment)) {
  throw new Error('The layout seed requires a configured Convex DEV deployment.')
}
const url = `https://${deployment.slice(4)}.convex.cloud`
const env = { ...process.env, CONVEX_DEPLOYMENT: deployment }
// The CLI resolves the authenticated user's personal DEV deployment.
for (const key of ['CONVEX_DEPLOY_KEY', 'CONVEX_DEPLOYMENT_TOKEN', 'CONVEX_SELF_HOSTED_URL', 'CONVEX_SELF_HOSTED_ADMIN_KEY'] as const) {
  delete (env as NodeJS.ProcessEnv)[key]
}

const settingsDir = mkdtempSync(join(tmpdir(), 'prehog-layout-seed-'))
try {
  const envFile = join(settingsDir, 'convex.env')
  writeFileSync(envFile, `CONVEX_DEPLOYMENT=${deployment}\n`)
  execFileSync('pnpm', [
    'exec', 'convex', 'run', '--env-file', envFile, '--deployment', 'dev', 'layoutPublishing:seedLayouts',
    JSON.stringify({ snapshots: { ...layouts, perspective }, expectedDevUrl: url, resetDev: reset }),
  ], { env, stdio: 'inherit' })
} finally {
  rmSync(settingsDir, { recursive: true, force: true })
}
