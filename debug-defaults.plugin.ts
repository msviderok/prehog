import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite-plus'

const ENDPOINT = '/__dev/asset-float-defaults'
const MAX_BODY_BYTES = 4096

const FIELD_SPEC = [
  { key: 'lift', cssVar: '--asset-float-lift', unit: 'px', fallback: -14, min: -120, max: 60 },
  { key: 'amp', cssVar: '--asset-float-amp', unit: 'px', fallback: -16, min: -120, max: 60 },
  { key: 'duration', cssVar: '--asset-float-duration', unit: 's', fallback: 2.2, min: 0.2, max: 15 },
  { key: 'restBrightness', cssVar: '--asset-shadow-rest-brightness', unit: '', fallback: 0.2, min: 0, max: 2 },
  { key: 'restOpacity', cssVar: '--asset-shadow-rest-opacity', unit: '', fallback: 0.88, min: 0, max: 1 },
  { key: 'lowBrightness', cssVar: '--asset-shadow-low-brightness', unit: '', fallback: 0.22, min: 0, max: 2 },
  { key: 'lowOpacity', cssVar: '--asset-shadow-low-opacity', unit: '', fallback: 0.75, min: 0, max: 1 },
  { key: 'lowScale', cssVar: '--asset-shadow-low-scale', unit: '', fallback: 0.94, min: 0.1, max: 2 },
  { key: 'peakBrightness', cssVar: '--asset-shadow-peak-brightness', unit: '', fallback: 0.32, min: 0, max: 2 },
  { key: 'peakOpacity', cssVar: '--asset-shadow-peak-opacity', unit: '', fallback: 0.3, min: 0, max: 1 },
  { key: 'peakBlur', cssVar: '--asset-shadow-peak-blur', unit: 'px', fallback: 3, min: 0, max: 30 },
  { key: 'peakScale', cssVar: '--asset-shadow-peak-scale', unit: '', fallback: 0.8, min: 0.1, max: 2 },
] as const

type FieldKey = (typeof FIELD_SPEC)[number]['key']
type DefaultsPayload = Record<FieldKey, number>

function parseDefaultsCss(source: string): DefaultsPayload {
  const result = {} as DefaultsPayload
  for (const field of FIELD_SPEC) {
    const match = new RegExp(`${field.cssVar}:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(source)
    const parsed = match ? Number(match[1]) : Number.NaN
    result[field.key] = Number.isFinite(parsed) ? parsed : field.fallback
  }
  return result
}

function formatDefaultsCss(values: DefaultsPayload): string {
  const lines = FIELD_SPEC.map((field) => `  ${field.cssVar}: ${values[field.key]}${field.unit};`)
  return [
    '/* Auto-updated by Prehog Debug Panel (dev). These are the live game defaults. */',
    ':root {',
    ...lines,
    '}',
    '',
  ].join('\n')
}

function sanitizePayload(raw: unknown): DefaultsPayload | null {
  if (!raw || typeof raw !== 'object') return null
  const input = raw as Record<string, unknown>
  const out = {} as DefaultsPayload
  for (const field of FIELD_SPEC) {
    const value = input[field.key]
    if (typeof value !== 'number' || !Number.isFinite(value)) return null
    const clamped = Math.max(field.min, Math.min(field.max, value))
    out[field.key] = Math.round(clamped * 1000) / 1000
  }
  return out
}

function writeAtomically(filePath: string, content: string) {
  const tmpPath = `${filePath}.${randomUUID()}.tmp`
  try {
    writeFileSync(tmpPath, content, { encoding: 'utf8', flag: 'wx' })
    renameSync(tmpPath, filePath)
  } finally {
    rmSync(tmpPath, { force: true })
  }
}

export function debugDefaultsPlugin(): Plugin {
  const defaultsPath = resolve(process.cwd(), 'src/styles/asset-float.defaults.css')

  return {
    name: 'prehog-debug-defaults',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(ENDPOINT, (req, res, next) => {
        if (req.method === 'GET') {
          try {
            const source = readFileSync(defaultsPath, 'utf8')
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify(parseDefaultsCss(source)))
          } catch (error) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: (error as Error).message }))
          }
          return
        }

        if (req.method === 'POST') {
          let bytes = 0
          const chunks: Buffer[] = []
          req.on('data', (chunk: Buffer) => {
            bytes += chunk.length
            if (bytes > MAX_BODY_BYTES) {
              res.statusCode = 413
              res.end(JSON.stringify({ error: 'Payload too large' }))
              req.destroy()
              return
            }
            chunks.push(chunk)
          })
          req.on('end', () => {
            if (res.writableEnded) return
            try {
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
              const sanitized = sanitizePayload(parsed)
              if (!sanitized) {
                res.statusCode = 400
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
                res.end(JSON.stringify({ error: 'Invalid defaults payload' }))
                return
              }
              writeAtomically(defaultsPath, formatDefaultsCss(sanitized))
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ ok: true, defaults: sanitized }))
            } catch (error) {
              res.statusCode = 400
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ error: (error as Error).message }))
            }
          })
          return
        }

        next()
      })
    },
  }
}
