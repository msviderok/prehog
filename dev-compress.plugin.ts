import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

const COMPRESSIBLE_RE = /^(?:text\/javascript|application\/javascript|text\/css)\b/
const INLINE_SOURCEMAP_RE = /\n\/\/# sourceMappingURL=data:[^\n]*\s*$/

/**
 * Dev only: drop inline sourcemaps and gzip the JS and CSS Vite serves (about 19 MB -> 2 MB),
 * so the dev server is usable from a phone. Only whole responses are touched: streamed HTML,
 * server functions and the HMR socket pass straight through.
 */
export function devCompressPlugin(): Plugin {
  return {
    name: 'prehog-dev-compress',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' || !/\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) return next()

        const end = res.end.bind(res) as (...args: unknown[]) => typeof res
        res.end = ((...args: unknown[]) => {
          const [body] = args
          const whole = typeof body === 'string' || body instanceof Uint8Array
          const type = String(res.getHeader('Content-Type') ?? '')
          if (
            !whole ||
            res.headersSent ||
            res.statusCode !== 200 ||
            res.hasHeader('Content-Encoding') ||
            !COMPRESSIBLE_RE.test(type)
          ) {
            return end(...args)
          }

          const source = typeof body === 'string' ? body : Buffer.from(body).toString('utf8')
          const gzipped = gzipSync(source.replace(INLINE_SOURCEMAP_RE, '\n'), { level: 1 })
          res.setHeader('Content-Encoding', 'gzip')
          res.setHeader('Content-Length', gzipped.byteLength)
          res.appendHeader('Vary', 'Accept-Encoding')
          return end(gzipped)
        }) as typeof res.end
        next()
      })
    },
  }
}
