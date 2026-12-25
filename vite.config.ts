import { engineBuildPlugin, enginePlugin } from './engine.plugin.ts'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/solid-start/plugin/vite'
import { nitro } from 'nitro/vite'
import { defineConfig, loadEnv } from 'vite-plus'
import { fmt } from './fmt.config'
import solidPlugin from 'vite-plugin-solid'
import { routeAssetsPlugin } from './assets.plugin.ts'
import { debugDefaultsPlugin } from './debug-defaults.plugin.ts'
import { devCompressPlugin } from './dev-compress.plugin.ts'
import { devReconnectPlugin } from './dev-reconnect.plugin.ts'
import { lucidePlugin } from './lucide.plugin.ts'

export default defineConfig(({ command, mode, isPreview }) => {
  const isVitest = command === 'serve' && !isPreview && process.env.VITEST
  const env = loadEnv(mode, process.cwd(), '')
  return {
    staged: {
      // '*': 'vp check --fix',
      '*': '',
    },
    fmt,
    lint: {
      plugins: ['import', 'typescript'],
      categories: {
        correctness: 'off',
      },
      env: {
        builtin: true,
        es2020: true,
        browser: true,
      },
      ignorePatterns: [
        '**/.claude/**',
        '**/.nx/**',
        '**/.scratch/**',
        '**/.svelte-kit/**',
        '**/build/**',
        '**/coverage/**',
        '**/dist/**',
        '**/snap/**',
        '**/vite.config.*.timestamp-*.*',
      ],
      settings: {
        tailwindcss: {
          entryPoint: 'src/styles/index.css',
        },
      },
      rules: {
        'tailwindcss/no-unknown-classes': 'warn',
        'tailwindcss/no-conflicting-classes': 'warn',
        'tailwindcss/enforce-sort-order': 'warn',
        'for-direction': 'warn',
        'no-async-promise-executor': 'warn',
        'no-case-declarations': 'warn',
        'no-class-assign': 'warn',
        'no-compare-neg-zero': 'warn',
        'no-cond-assign': 'warn',
        'no-constant-binary-expression': 'warn',
        'no-constant-condition': 'warn',
        'no-control-regex': 'warn',
        'no-debugger': 'warn',
        'no-delete-var': 'warn',
        'no-dupe-else-if': 'warn',
        'no-duplicate-case': 'warn',
        'no-empty-character-class': 'warn',
        'no-empty-pattern': 'warn',
        'no-empty-static-block': 'warn',
        'no-ex-assign': 'warn',
        'no-extra-boolean-cast': 'warn',
        'no-fallthrough': 'warn',
        'no-global-assign': 'warn',
        'no-invalid-regexp': 'warn',
        'no-irregular-whitespace': 'warn',
        'no-loss-of-precision': 'warn',
        'no-misleading-character-class': 'warn',
        'no-nonoctal-decimal-escape': 'warn',
        'no-regex-spaces': 'warn',
        'no-self-assign': 'warn',
        'no-shadow': 'warn',
        'no-shadow-restricted-names': 'warn',
        'no-sparse-arrays': 'warn',
        'no-unsafe-finally': 'warn',
        'no-unsafe-optional-chaining': 'warn',
        'no-unused-labels': 'warn',
        'no-unused-private-class-members': 'warn',
        'no-useless-backreference': 'warn',
        'no-useless-catch': 'warn',
        'no-useless-escape': 'warn',
        'no-unassigned-vars': 'off',
        'no-var': 'warn',
        'no-with': 'warn',
        'no-unused-vars': 'warn',
        'no-unused-expressions': [
          'warn',
          {
            allowTernary: true,
          },
        ],
        'prefer-const': 'warn',
        'require-yield': 'warn',
        'use-isnan': 'warn',
        'valid-typeof': 'warn',
        'import/first': 'warn',
        'import/no-commonjs': 'warn',
        'import/no-duplicates': 'warn',
        'typescript/array-type': 'off',
        'typescript/ban-ts-comment': [
          'warn',
          {
            'ts-expect-error': false,
            'ts-ignore': 'allow-with-description',
          },
        ],
        'typescript/consistent-type-imports': [
          'warn',
          {
            prefer: 'type-imports',
          },
        ],
        'typescript/no-duplicate-enum-values': 'warn',
        'typescript/no-extra-non-null-assertion': 'warn',
        'typescript/no-inferrable-types': [
          'warn',
          {
            ignoreParameters: true,
          },
        ],
        'typescript/no-misused-new': 'warn',
        'typescript/no-namespace': [
          'warn',
          {
            allowDeclarations: true,
          },
        ],
        'typescript/no-non-null-asserted-optional-chain': 'warn',
        'typescript/no-unsafe-function-type': 'warn',
        'typescript/no-wrapper-object-types': 'warn',
        'typescript/prefer-as-const': 'warn',
        'typescript/prefer-for-of': 'warn',
        'typescript/triple-slash-reference': 'warn',
        'vite-plus/prefer-vite-plus-imports': 'warn',
        'shadcn/no-arbitrary-values': 'off',
      },
      options: {
        typeAware: true,
        typeCheck: true,
      },
      jsPlugins: [
        {
          name: 'vite-plus',
          specifier: 'vite-plus/oxlint-plugin',
        },
        '@shadcn/lint',
        'oxlint-tailwindcss',
      ],
    },
    test: {
      exclude: [
        '**/node_modules/**',
        '**/.git/**',
        '**/.claude/**',
        '**/.scratch/**',
        // Written for `node --test`. `pnpm gate` runs them.
        'engine/**/*.test.mjs',
        'engine-bridge/**/*.test.mjs',
      ],
    },
    server: {
      port: 3000,
    },
    resolve: {
      tsconfigPaths: true,
    },
    // Unit tests need JSX, nothing else. Setting up the whole app first takes longer than running them.
    plugins: isVitest
      ? [solidPlugin({ ssr: true })]
      : [
          devCompressPlugin(),
          devReconnectPlugin(),
          lucidePlugin(),
          enginePlugin(),
          engineBuildPlugin(),
          nitro(),
          tanstackStart(),
          solidPlugin({ ssr: true }),
          tailwindcss(),
          routeAssetsPlugin(),
          debugDefaultsPlugin(),
        ],
    environments: {
      ssr: {
        define: {
          'process.env.CLERK_SECRET_KEY': JSON.stringify(env.CLERK_SECRET_KEY),
          'process.env.CLERK_JWT_ISSUER_DOMAIN': JSON.stringify(env.CLERK_JWT_ISSUER_DOMAIN),
          'process.env.VITE_CONVEX_URL': JSON.stringify(env.VITE_CONVEX_URL),
          'process.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify(env.VITE_CLERK_PUBLISHABLE_KEY),
        },
      },
    },
  }
})
