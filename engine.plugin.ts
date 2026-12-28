import { libraryMiddleware } from './engine/server/library'
import type { Plugin } from 'vite'

// Separate client-only compiler. Never let the game's Solid 1 transform see editor JSX.
export function enginePlugin(): Plugin {
  return {
    name: 'prehog-engine',
    apply: 'serve',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use(libraryMiddleware())
      let assets: Promise<Map<string, string | Uint8Array>> | undefined
      server.watcher.on('all', (_, file) => {
        if (/\/(engine\/src|engine-bridge)\/|\/engine\/index\.html$/.test(file)) {
          assets = undefined
          server.ws.send({ type: 'custom', event: 'engine:update', data: { t: Date.now() } })
        }
      })
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || req.method !== 'GET') return next()
        const { pathname } = new URL(req.url, 'http://localhost')
        const asset = pathname.startsWith('/engine/assets/')
        if (['/engine', '/engine/', '/engine/components'].includes(pathname)) {
          res.writeHead(302, {
            Location: pathname.endsWith('components') ? '/?engine=components' : '/?engine',
          })
          return res.end()
        }
        if (!asset) return next()
        const name = pathname.slice('/engine/'.length)
        try {
          assets ??= import('./engine/build.mjs').then((m) => m.bundle())
          const content = (await assets).get(name)
          if (!content) return next()
          const type = name.endsWith('.js')
            ? 'text/javascript'
            : name.endsWith('.css')
              ? 'text/css'
              : name.endsWith('.woff2')
                ? 'font/woff2'
                : 'text/html'
          res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' })
          res.end(content)
        } catch (error) {
          assets = undefined
          next(error)
        }
      })
    },
  }
}

// Keep the Solid 2 compiler separate from the game's Solid 1 client and SSR builds.
export function engineBuildPlugin(): Plugin {
  return {
    name: 'prehog-engine-build',
    apply: 'build',
    applyToEnvironment(environment) {
      return environment.name === 'client'
    },
    async generateBundle() {
      const { bundle } = await import('./engine/build.mjs')
      for (const [name, source] of await bundle()) {
        this.emitFile({ type: 'asset', fileName: `engine/${name}`, source })
      }
    },
  }
}
