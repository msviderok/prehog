// Shared by `vp fmt`/`vp check` (vite.config.ts) and the generated-file writer in assets.plugin.ts.
import type { UserConfig } from 'vite-plus'

export const fmt: NonNullable<UserConfig['fmt']> = {
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 120,
  sortPackageJson: false,
  ignorePatterns: [
    'package-lock.json',
    'pnpm-lock.yaml',
    'yarn.lock',
    '.agents',
    '.claude',
    '.scratch',
    '.vite-hooks',
    '*.gen.ts',
    '*.gen.d.ts',
    '**/_generated',
  ],
  sortTailwindcss: {
    stylesheet: './src/styles/index.css',
    functions: ['cn', 'tv'],
  },
  overrides: [
    {
      // The engine is a separate Solid 2 package written in Oxfmt's default style.
      files: ['engine/**'],
      options: { semi: true, singleQuote: false, printWidth: 100 },
    },
  ],
}
