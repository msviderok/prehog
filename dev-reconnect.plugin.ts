import type { Plugin } from 'vite'

const CLIENT_RE = /\/client\/client\.mjs$/
const CUSTOM_CASE = 'await activeHmrClient.notifyListeners(payload.event, payload.data);'
const RELOAD_RE = /(await waitForSuccessfulPing\([^)]*\);\s*)location\.reload\(\);/

/** Runs inside Vite's own browser client. `version` counts the code changes this page has heard of. */
const RECONNECT = `
let prehogVersion; // undefined until the first hello
let prehogHello;
function prehogOnVersion({ hello, version }) {
  if (hello && prehogVersion !== undefined && prehogVersion !== version) location.reload();
  prehogVersion = version;
  if (hello) prehogHello?.();
}
async function prehogReconnect() {
  const hello = new Promise((resolve) => (prehogHello = () => resolve(true)));
  await transport.connect(createHMRHandler(handleMessage));
  const timeout = new Promise((resolve) => setTimeout(resolve, 2000, false));
  // Refused: the server restarted and no longer knows this page.
  if (!(await Promise.race([hello, timeout]))) location.reload();
}
`

/**
 * Dev only: a phone tunnel often drops the HMR socket while the server is fine. Vite answers any
 * drop with a full page reload, so the game loads twice. Reconnect instead, and reload only when
 * the server restarted or code changed while the page was cut off.
 */
export function devReconnectPlugin(): Plugin {
  let version = 0

  return {
    name: 'prehog-dev-reconnect',
    apply: 'serve',
    configureServer({ ws }) {
      const message = (hello: boolean) => ({
        type: 'custom' as const,
        event: 'prehog:version',
        data: { hello, version },
      })

      const send = ws.send.bind(ws) as (...args: unknown[]) => void
      ws.send = ((...args: unknown[]) => {
        send(...args)
        const type = (args[0] as { type?: string } | undefined)?.type
        if (type !== 'update' && type !== 'full-reload' && type !== 'prune') return
        version++
        send(message(false))
      }) as typeof ws.send

      ws.on('connection', (socket) => socket.send(JSON.stringify(message(true))))
    },
    transform(code, id) {
      if (!CLIENT_RE.test(id.split('?')[0]!)) return
      if (!code.includes(CUSTOM_CASE) || !RELOAD_RE.test(code)) {
        this.warn('Vite changed its client: a dropped HMR socket reloads the page again.')
        return
      }
      return {
        code:
          code
            .replace(
              CUSTOM_CASE,
              `if (payload.event === "prehog:version") prehogOnVersion(payload.data);\n${CUSTOM_CASE}`,
            )
            .replace(RELOAD_RE, '$1await prehogReconnect();') + RECONNECT,
        map: null,
      }
    },
  }
}
