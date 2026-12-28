#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const dryRun = process.argv.includes('--dry-run')
const root = process.cwd()
const filesDir = path.join(root, 'src', 'audio', 'files')
const manifestPath = path.join(root, 'src', 'audio', 'manifest.json')

const MIME_BY_EXT = {
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
}

function probeAudio(filePath) {
  const res = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'a:0',
      '-show_entries',
      'stream=sample_rate,channels:format=duration',
      '-of',
      'json',
      filePath,
    ],
    { encoding: 'utf8' },
  )
  if (res.status !== 0) return {}
  try {
    const parsed = JSON.parse(res.stdout)
    const stream = parsed.streams?.[0] ?? {}
    const duration = Number(parsed.format?.duration)
    const sampleRate = Number(stream.sample_rate)
    const channels = Number(stream.channels)
    return {
      ...(Number.isFinite(duration) && duration > 0 ? { duration: Number(duration.toFixed(3)) } : {}),
      ...(Number.isFinite(sampleRate) && sampleRate > 0 ? { sampleRate } : {}),
      ...(channels === 1 || channels === 2 ? { channels: channels === 1 ? 'mono' : 'stereo' } : {}),
    }
  } catch {
    return {}
  }
}

function loadManifest() {
  if (!existsSync(manifestPath)) return {}
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch {
    return {}
  }
}

function saveManifest(manifest) {
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(manifestPath, JSON.stringify(sorted, null, 2) + '\n')
}

function validUploadUrl(key, url) {
  try {
    const parsed = new URL(url)
    return Boolean(key) && parsed.protocol === 'https:' && parsed.pathname === `/f/${key}`
  } catch {
    return false
  }
}

if (!existsSync(filesDir)) {
  console.error(`[upload-sfx] Missing directory: ${filesDir}`)
  process.exit(1)
}

const files = readdirSync(filesDir)
  .filter((name) => !name.startsWith('.'))
  .sort()

const manifest = loadManifest()
const token = process.env.UPLOADTHING_TOKEN

if (!dryRun && !token) {
  console.error('[upload-sfx] UPLOADTHING_TOKEN is not set.')
  process.exit(1)
}

let client
let UTFileCtor
if (!dryRun) {
  const { UTApi, UTFile } = await import('uploadthing/server')
  client = new UTApi({ token, logLevel: 'None' })
  UTFileCtor = UTFile
}

let uploaded = 0
let skipped = 0

for (const name of files) {
  const filePath = path.join(filesDir, name)
  const ext = path.extname(name).slice(1).toLowerCase()
  const mime = MIME_BY_EXT[ext]
  if (!mime) {
    console.warn(`[upload-sfx] Skipping unsupported file: ${name}`)
    continue
  }
  const bytes = readFileSync(filePath)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const meta = probeAudio(filePath)
  const existing = manifest[name]

  if (existing && existing.sha256 === sha256 && validUploadUrl(existing.key, existing.url)) {
    manifest[name] = { ...existing, size: bytes.byteLength, format: ext, mime, ...meta }
    skipped++
    console.log(`[skip] ${name} (${bytes.byteLength} B)`)
    continue
  }

  if (dryRun) {
    console.log(
      `[dry-run] ${name} (${bytes.byteLength} B, ${meta.duration ?? '?'}s, ${meta.sampleRate ?? '?'}Hz, ${meta.channels ?? '?'})`,
    )
    continue
  }

  const response = await client.uploadFiles(new UTFileCtor([bytes], `${sha256}.${ext}`, { type: mime }))
  if (response.error) {
    console.error(`[error] ${name}: ${response.error.code} ${response.error.message}`)
    process.exit(1)
  }
  const { key, ufsUrl: url } = response.data
  if (!validUploadUrl(key, url)) {
    console.error(`[error] ${name}: invalid upload URL returned`)
    process.exit(1)
  }

  manifest[name] = {
    sha256,
    key,
    url,
    size: bytes.byteLength,
    format: ext,
    mime,
    ...meta,
  }
  saveManifest(manifest)
  uploaded++
  console.log(`[ok] ${name} -> ${url} (${meta.duration ?? '?'}s)`)
}

if (!dryRun) {
  saveManifest(manifest)
  console.log(`[upload-sfx] Done: ${uploaded} uploaded, ${skipped} skipped, ${Object.keys(manifest).length} total.`)
}
