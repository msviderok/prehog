#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import net from 'node:net'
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

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', (err) => {
      if (err.code === 'EAFNOSUPPORT' || err.code === 'EADDRNOTAVAIL') {
        resolve(true)
        return
      }
      resolve(false)
    })
    server.listen({ port, host }, () => {
      server.close(() => resolve(true))
    })
  })
}

async function isPortFree(port) {
  return (await canListen(port, '127.0.0.1')) && (await canListen(port, '::1'))
}

async function resolvePort() {
  if (process.env.PORT) {
    const parsed = Number(process.env.PORT)
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      return parsed
    }
    console.error(`[play] Invalid PORT value: ${process.env.PORT}`)
    process.exit(1)
  }

  const mainRoot = findMainRepoRoot()
  const isWorktree = Boolean(mainRoot && path.resolve(mainRoot) !== path.resolve(cwd))
  const startPort = isWorktree ? 3001 : 3000

  for (let port = startPort; port < startPort + 100; port++) {
    if (await isPortFree(port)) return port
  }
  console.error(`[play] Could not find a free port starting at ${startPort}.`)
  process.exit(1)
}

const port = await resolvePort()
const url = `http://localhost:${port}`

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

console.log(`[play] Starting Convex and Vite dev server (${url})...`)
startService('convex', '35', ['convex', 'dev'])
startService('web', '36', ['exec', 'vp', 'dev', '--port', String(port), '--strictPort'])
