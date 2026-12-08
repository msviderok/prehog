#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const cwd = process.cwd()

function findMainRepoRoot() {
  if (process.env.T3CODE_PROJECT_ROOT) {
    return process.env.T3CODE_PROJECT_ROOT
  }
  const res = spawnSync('git', ['rev-parse', '--git-common-dir'], {
    cwd,
    encoding: 'utf8',
  })
  if (res.status === 0 && res.stdout.trim()) {
    const commonDir = path.resolve(cwd, res.stdout.trim())
    return path.dirname(commonDir)
  }
  return null
}

function ensureEnvLocal() {
  const localEnv = path.join(cwd, '.env.local')
  if (existsSync(localEnv)) return

  const mainRoot = findMainRepoRoot()
  const sourceEnv = mainRoot ? path.join(mainRoot, '.env.local') : null
  if (sourceEnv && sourceEnv !== localEnv && existsSync(sourceEnv)) {
    console.log(`[play] Copying .env.local from ${sourceEnv}`)
    copyFileSync(sourceEnv, localEnv)
    return
  }

  console.error('[play] Missing .env.local and could not find one in the main repo root.')
  process.exit(1)
}

function ensureNodeModules() {
  if (existsSync(path.join(cwd, 'node_modules'))) return

  console.log('[play] node_modules missing, running pnpm install --prefer-offline --frozen-lockfile...')
  let res = spawnSync('pnpm', ['install', '--prefer-offline', '--frozen-lockfile'], {
    cwd,
    stdio: 'inherit',
  })
  if (res.status !== 0) {
    console.log('[play] Lockfile changed, retrying pnpm install --prefer-offline...')
    res = spawnSync('pnpm', ['install', '--prefer-offline'], {
      cwd,
      stdio: 'inherit',
    })
  }
  if (res.status !== 0) {
    process.exit(res.status ?? 1)
  }
}

function prefixStream(stream, prefix, target) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`)
    }
  })
  stream.on('end', () => {
    if (buffer) {
      target.write(`${prefix} ${buffer}\n`)
    }
  })
}

ensureEnvLocal()
ensureNodeModules()

const children = []
let shuttingDown = false

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (child.exitCode === null && !child.killed) {
      child.kill('SIGTERM')
    }
  }
  setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && !child.killed) {
        child.kill('SIGKILL')
      }
    }
    process.exit(exitCode)
  }, 3000).unref()
}

function startService(name, color, args) {
  const prefix = `\x1b[${color}m[${name}]\x1b[0m`
  const child = spawn('pnpm', args, {
    cwd,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  children.push(child)

  prefixStream(child.stdout, prefix, process.stdout)
  prefixStream(child.stderr, prefix, process.stderr)

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `[play] ${name} exited (${signal ? `signal ${signal}` : `code ${code ?? 0}`}), stopping all services...`,
      )
      shutdown(code ?? 1)
    } else if (children.every((c) => c.exitCode !== null || c.signalCode !== null)) {
      process.exit(0)
    }
  })

  return child
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

console.log('[play] Starting Convex and Vite dev server (http://localhost:3000)...')
startService('convex', '35', ['convex', 'dev'])
startService('web', '36', ['dev'])
