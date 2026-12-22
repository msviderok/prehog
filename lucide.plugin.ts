import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const IMPORT_RE = /import\s*\{([^{}]*)\}\s*from\s*(['"])lucide-solid\2;?/g
const EXPORT_RE = /export \{([^}]*)\} from '\.\/icons\/([\w-]+)\.mjs'/g

/**
 * Dev only: point `import { XIcon } from 'lucide-solid'` at that icon's own file.
 * Unbundled, the package index makes the browser fetch every icon (~2,400 requests),
 * which is invisible on localhost but stalls the page through a phone tunnel.
 */
export function lucidePlugin(): Plugin {
  let icons: Map<string, string> | undefined

  function readIcons() {
    const index = readFileSync(resolve('node_modules/lucide-solid/dist/esm/lucide-solid.mjs'), 'utf8')
    const map = new Map<string, string>()
    for (const [, names, file] of index.matchAll(EXPORT_RE)) {
      for (const [, name] of names!.matchAll(/default as (\w+)/g)) map.set(name!, file!)
    }
    return map
  }

  return {
    name: 'prehog-lucide',
    apply: 'serve',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('/node_modules/') || !code.includes('lucide-solid')) return
      const files = (icons ??= readIcons())

      const next = code.replace(IMPORT_RE, (statement, list: string) => {
        const imports: string[] = []
        for (const part of list.split(',')) {
          const specifier = part.trim()
          if (!specifier) continue
          const [, name, alias] = /^(\w+)(?:\s+as\s+(\w+))?$/.exec(specifier) ?? []
          const file = name && files.get(name)
          // Not a plain icon (a type, LucideProvider…): keep the original import.
          if (!file) return statement
          imports.push(`import ${alias ?? name} from 'lucide-solid/icons/${file}';`)
        }
        // Keep the line count so stack traces still point at the right line.
        return imports.join(' ') + '\n'.repeat(statement.split('\n').length - 1)
      })
      return next === code ? undefined : { code: next, map: null }
    },
  }
}
