#!/usr/bin/env node
// Convert source audio files into optimized WebM/Opus assets for the game.
//
// Usage:
//   pnpm audio:optimize <file...> [options]
//   pnpm audio:optimize --dir <inputDir> [options]
//
// Options:
//   --out <dir>        Output directory (default: src/audio/files)
//   --name <slug>      Output base filename when converting a single file
//   --preset <preset>  music (96k) | sfx (64k) (default: music)
//   --bitrate <rate>   Override audio bitrate (e.g. 96k, 128k, 64k)
//   --m4a              Also emit an AAC .m4a fallback for older Safari
//   --force            Overwrite existing output files
//   --help             Show this message
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const PRESETS = {
  music: { bitrate: '96k', application: 'audio' },
  sfx: { bitrate: '64k', application: 'audio' },
}

const AUDIO_EXTS = new Set(['.wav', '.flac', '.aif', '.aiff', '.mp3', '.m4a', '.ogg', '.opus', '.webm'])
const DEFAULT_OUT = 'src/audio/files'

function usage() {
  console.log(`Usage:
  pnpm audio:optimize <file...> [options]
  pnpm audio:optimize --dir <inputDir> [options]

Options:
  --out <dir>        Output directory (default: ${DEFAULT_OUT})
  --name <slug>      Output base filename (single file only)
  --preset <preset>  music (96k) | sfx (64k) (default: music)
  --bitrate <rate>   Override audio bitrate (e.g. 96k, 128k, 64k)
  --m4a              Also emit an AAC .m4a fallback for older Safari
  --force            Overwrite existing output files
  --help             Show this message`)
}

function fail(message) {
  console.error(`error: ${message}`)
  process.exit(1)
}

function checkTools() {
  for (const bin of ['ffmpeg', 'ffprobe']) {
    const res = spawnSync(bin, ['-version'], { stdio: 'ignore' })
    if (res.error || res.status !== 0) {
      fail(`${bin} not found. Install ffmpeg (e.g. \`brew install ffmpeg\`).`)
    }
  }
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function probeDuration(file) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file],
    { encoding: 'utf8' },
  )
  const seconds = Number.parseFloat(res.stdout.trim())
  return Number.isFinite(seconds) ? seconds : null
}

function encode(input, output, codecArgs) {
  const ext = extname(output)
  const temp = `${output.slice(0, -ext.length)}.tmp${ext}`
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    input,
    '-vn',
    '-map_metadata',
    '-1',
    ...codecArgs,
    temp,
  ]
  const res = spawnSync('ffmpeg', args, { stdio: 'pipe', encoding: 'utf8' })
  if (res.status !== 0) {
    if (existsSync(temp)) rmSync(temp)
    fail(`ffmpeg failed for ${basename(input)}:\n${res.stderr.trim()}`)
  }
  renameSync(temp, output)
}

function collectInputs(positionals, dir) {
  const files = positionals.map((file) => resolve(file))
  if (dir) {
    const dirPath = resolve(dir)
    if (!existsSync(dirPath) || !statSync(dirPath).isDirectory()) {
      fail(`Directory not found: ${dir}`)
    }
    for (const entry of readdirSync(dirPath).sort()) {
      const full = join(dirPath, entry)
      if (statSync(full).isFile() && AUDIO_EXTS.has(extname(entry).toLowerCase())) {
        files.push(full)
      }
    }
  }
  for (const file of files) {
    if (!existsSync(file) || !statSync(file).isFile()) {
      fail(`Input file not found: ${file}`)
    }
  }
  return files
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: 'string' },
    out: { type: 'string', default: DEFAULT_OUT },
    name: { type: 'string' },
    preset: { type: 'string', default: 'music' },
    bitrate: { type: 'string' },
    m4a: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

if (values.help) {
  usage()
  process.exit(0)
}

const preset = PRESETS[values.preset]
if (!preset) fail(`Unknown preset "${values.preset}". Expected one of: ${Object.keys(PRESETS).join(', ')}.`)

const inputs = collectInputs(positionals, values.dir)
if (inputs.length === 0) {
  usage()
  process.exit(1)
}
if (values.name && inputs.length > 1) {
  fail('--name can only be used with a single input file.')
}

checkTools()

const outDir = resolve(values.out)
mkdirSync(outDir, { recursive: true })

const bitrate = values.bitrate ?? preset.bitrate
const opusArgs = [
  '-ar',
  '48000',
  '-c:a',
  'libopus',
  '-b:a',
  bitrate,
  '-vbr',
  'on',
  '-compression_level',
  '10',
  '-application',
  preset.application,
]
const m4aArgs = ['-ar', '48000', '-c:a', 'aac', '-b:a', bitrate, '-movflags', '+faststart']

for (const input of inputs) {
  const stem = slugify(values.name ?? basename(input, extname(input)))
  if (!stem) fail(`Could not derive output filename from "${input}".`)

  const inBytes = statSync(input).size
  const duration = probeDuration(input)
  const durationLabel = duration !== null ? `${duration.toFixed(2)}s` : 'unknown duration'

  const targets = [
    { path: join(outDir, `${stem}.webm`), args: opusArgs, label: `opus ${bitrate}` },
    ...(values.m4a ? [{ path: join(outDir, `${stem}.m4a`), args: m4aArgs, label: `aac ${bitrate}` }] : []),
  ]

  for (const target of targets) {
    if (existsSync(target.path) && !values.force) {
      console.log(`skip  ${target.path} (exists; pass --force to overwrite)`)
      continue
    }
    encode(input, target.path, target.args)
    const outBytes = statSync(target.path).size
    const saved = (((inBytes - outBytes) / inBytes) * 100).toFixed(1)
    console.log(
      `ok    ${basename(input)} -> ${basename(target.path)} (${target.label}, ${durationLabel}): ${formatBytes(inBytes)} -> ${formatBytes(outBytes)} (${saved}% smaller)`,
    )
  }
}
