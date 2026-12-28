# Plan 006: The game's tools look like the engine's, and a test keeps it so

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- src/components/game-ui/EngineTools.tsx src/components/game-ui/EngineToolsUi.tsx src/components/game-ui/engine-tools.css engine/src/styles`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/005-tidy-the-stylesheet.md
- **Category**: tech-debt
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

The panels Feel, Player and Mix are drawn by the game, which has another version of Solid and can't import the engine's components. It has a copy in `EngineToolsUi.tsx`. `engine/DESIGN.md` says "Change both together", but nothing checks it, and the two have drifted. After this plan the copy uses the engine's tokens and a script compares the two.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

- `src/components/game-ui/EngineToolsUi.tsx`: `ToolSection`, `ToolButton`, `ToolChoice`, `ToolCheck`, `ToolSlider`.
- `src/components/game-ui/engine-tools.css`: their styles. Files in `src/` use single quotes, no semicolons and 120 columns.
- The tools are slotted into the engine, so they inherit its custom properties, including `--e-*` from `engine/src/styles/tokens.css`. That is why those start with `--e-`: `--text-sm` would change Tailwind's.

Differences at `88cb0d9`:

|                | Engine                                | Game's copy |
| -------------- | ------------------------------------- | ----------- |
| Slider columns | 62px / 54px (76 / 62 since plan 004)  | 76px / 62px |
| One of a few   | 26px high (since plan 004)            | 28px        |
| Checkbox       | before its label                      | after it    |
| Focus ring     | `outline-offset: -2px`                | `1px`       |
| "On"           | grey fill, teal icon (since plan 002) | grey fill   |
| Press          | scales to 0.97                        | nothing     |

`EngineTools.tsx:460-478` draws the readouts with Tailwind (`font-mono text-[11px] …`) and not with `.tool-pairs`, which exists for that.

## Commands you will need

| Purpose                                     | Command                                                            | Expected on success                  |
| ------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------ |
| Install (only if `node_modules` is missing) | `pnpm install --frozen-lockfile`                                   | exit 0                               |
| Engine types                                | `pnpm --dir engine run check`                                      | exit 0, no output from `tsc`         |
| Engine design check                         | `pnpm --dir engine run verify:ds`                                  | `Prehog Engine · b5de5C2ni verified` |
| Engine tests                                | `node --test 'engine/**/*.test.mjs' 'engine-bridge/**/*.test.mjs'` | `fail 0`                             |
| Format                                      | `pnpm exec vp fmt <changed files>`                                 | exit 0                               |
| Everything                                  | `pnpm gate --build`                                                | `All green`                          |

Run every command from the repository root. Use `pnpm exec` or `pnpm dlx`, never `npx`.

The game has its own design check: `pnpm verify:ds` → exit 0.

## Scope

**In scope**: `src/components/game-ui/EngineToolsUi.tsx`, `src/components/game-ui/engine-tools.css`, `src/components/game-ui/EngineTools.tsx` (only the readouts), `engine/design-rules.mjs` and `engine/design-rules.test.mjs` (create), `engine/verify-design-system.mjs`.

**Out of scope**: the game's own UI in `src/components/game-ui/`, `chrome.css`, `windows.css`; the props of the `Tool*` components; what the tools do.

## Git workflow

- Work on the current branch, or on `advisor/006-game-copy` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

## Steps

### Step 1: Add the rules file

Create `engine/design-rules.mjs`. Plan 007 uses the other functions in it.

```js
/** The rules of `DESIGN.md` that a machine can check. Each takes sources and answers what is wrong with them. */

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (text) => text.replace(/[^\n]/g, ' '))
const lineOf = (source, index) => source.slice(0, index).split('\n').length
function matches(file, source, pattern, message) {
  return [...source.matchAll(pattern)].map((match) => `${file}:${lineOf(source, match.index)} ${message(match)}`)
}

const instead = {
  button: 'Button, Action or Toggle',
  select: 'Select',
  input: 'TextField, SearchField, NumberField, Adjustment or Check',
  textarea: 'a new primitive in components/ui',
  dialog: 'Dialog',
  label: 'FormRow or Check',
  kbd: 'Kbd',
  hr: 'Divider',
  a: 'TextLink',
  h1: 'Dialog, Section or GroupHead',
  h2: 'Dialog, Section or GroupHead',
  h3: 'Dialog, Section or GroupHead',
  h4: 'Dialog, Section or GroupHead',
}
/** A file outside `components/ui`: it puts primitives together and has none of its own. */
export function featureRules(file, source) {
  return [
    ...matches(
      file,
      source,
      new RegExp(`<(${Object.keys(instead).join('|')})(?=[\\s>])`, 'g'),
      ([, tag]) => `<${tag}> is not allowed here, use ${instead[tag]}`,
    ),
    ...matches(file, source, /@ui-sdk\/\w+/g, ([name]) => `${name} belongs into components/ui`),
    ...matches(
      file,
      source,
      /\bdata-(variant|size)=/g,
      ([, name]) => `data-${name} is set by the component, use the prop "${name}"`,
    ),
  ]
}

const colours = /:[^;{}]*?(?<![-\w])(orange|dodgerblue|red|green|blue|yellow|black|gr[ae]y|teal|purple|pink)(?![-\w])/g
/** Any stylesheet but `theme.css`. Only `tokens.css` may name a colour. */
export function styleRules(file, css) {
  const source = strip(css)
  const sizes = [...source.matchAll(/(?<![-\w])(font-size|gap|row-gap|column-gap):\s*([^;}]+)/g)]
    .filter(([, , value]) =>
      value
        .trim()
        .split(/\s+/)
        .some((part) => !/^(?:0|1px|inherit|var\(--e-[\w-]+\))$/.test(part)),
    )
    .map(
      (match) =>
        `${file}:${lineOf(source, match.index)} ${match[1]}: ${match[2].trim()} is not a token, use var(--e-…)`,
    )
  return [
    ...sizes,
    ...matches(
      file,
      source,
      /border-(?:top|bottom|start|end)-(?:left|right|start|end)-radius:/g,
      () => 'use border-radius: var(--radius) or var(--round)',
    ),
    ...(file.endsWith('tokens.css') ? [] : matches(file, source, colours, ([, name]) => `${name} is not a token`)),
  ]
}

/** The same selector twice in one stylesheet: the second one changes the first from far away. */
export function repeatedSelectors(file, css) {
  const seen = new Map()
  const found = []
  let depth = 0
  let start = 0
  const source = strip(css)
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === ';' && depth === 0) start = i + 1
    if (char === '{') {
      if (depth++ === 0) {
        const selector = source.slice(start, i).trim().replace(/\s+/g, ' ')
        if (!selector.startsWith('@')) {
          const line = lineOf(source, start + source.slice(start, i).search(/\S/))
          if (seen.has(selector)) found.push(`${file}:${line} ${selector} is already at line ${seen.get(selector)}`)
          else seen.set(selector, line)
        }
      }
    }
    if (char === '}' && --depth === 0) start = i + 1
  }
  return found
}

/** Classes that are written but have no style, and styles for classes nobody writes. */
export function classRules(styles, scripts) {
  const defined = new Map()
  for (const [file, css] of styles) {
    const source = strip(css)
    for (const match of source.matchAll(/\.([a-z][\w-]*)/gi))
      if (!defined.has(match[1])) defined.set(match[1], `${file}:${lineOf(source, match.index)}`)
  }
  const found = []
  const code = [...scripts].map(([, source]) => source).join('\n')
  for (const [file, source] of scripts)
    for (const match of source.matchAll(/(?<![-\w])class="([^"]*)"/g))
      for (const name of match[1].split(/\s+/).filter(Boolean))
        if (!defined.has(name)) found.push(`${file}:${lineOf(source, match.index)} class "${name}" has no style`)
  for (const [name, place] of defined)
    if (!new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(code)) found.push(`${place} .${name} is not used`)
  return found
}

/** Components of `components/ui` that `/?engine=components` does not show. */
export function missingFromCatalogue(primitives, catalogue, except = []) {
  const names = [...primitives].flatMap(([, source]) =>
    [...source.matchAll(/^export function ([A-Z]\w*)/gm)].map((match) => match[1]),
  )
  return names
    .filter((name) => !except.includes(name) && !new RegExp(`<${name}\\b`).test(catalogue))
    .map((name) => `components/Components.tsx does not show <${name}>`)
}

/** What a selector sets at the top level of a stylesheet. */
export function declarations(css, selector) {
  const result = {}
  const top = strip(css).replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
  for (const [, head, body] of top.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!head.split(',').some((one) => one.trim().replace(/\s+/g, ' ').replaceAll("'", '"') === selector)) continue
    for (const line of body.split(';')) {
      const at = line.indexOf(':')
      if (at > 0)
        result[line.slice(0, at).trim()] = line
          .slice(at + 1)
          .trim()
          .replace(/\s+/g, ' ')
          .replaceAll("'", '"')
    }
  }
  return result
}
/** The game's copy of a control against the engine's. */
export function parity(engine, game, pairs) {
  return pairs.flatMap(([ours, theirs, properties]) => {
    const a = declarations(engine, ours)
    const b = declarations(game, theirs)
    return properties
      .filter((name) => a[name] !== b[name] || a[name] === undefined)
      .map((name) => `${theirs} { ${name}: ${b[name]} } should be ${a[name]}, as in ${ours}`)
  })
}
```

Create `engine/design-rules.test.mjs`:

```js
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  classRules,
  declarations,
  featureRules,
  missingFromCatalogue,
  parity,
  repeatedSelectors,
  styleRules,
} from './design-rules.mjs'

test('a feature has no elements and no ui-sdk of its own', () => {
  assert.deepEqual(featureRules('a.tsx', '<Button>\n<TextField />'), [])
  assert.equal(featureRules('a.tsx', '<div>\n<button\n').length, 1)
  assert.match(featureRules('a.tsx', '\n<kbd>')[0], /^a\.tsx:2 .*use Kbd/)
  assert.equal(featureRules('a.tsx', 'import "@ui-sdk/solid/tabs"').length, 1)
  assert.equal(featureRules('a.tsx', '<Action data-size="icon" />').length, 1)
})
test('sizes and colours are tokens', () => {
  assert.deepEqual(styleRules('a.css', '.a { gap: 0 var(--e-space-2); font-size: inherit; }'), [])
  assert.equal(styleRules('a.css', '.a { gap: 6px; font-size: 13px; }').length, 2)
  assert.equal(styleRules('a.css', '.a { color: orange; }').length, 1)
  assert.deepEqual(styleRules('tokens.css', ':host { --halt: orange; }'), [])
  assert.deepEqual(styleRules('a.css', '/* gap: 6px; */'), [])
  assert.equal(styleRules('a.css', '.a { border-top-left-radius: 50%; }').length, 1)
})
test('a selector stands once, but may come back in a media query', () => {
  assert.deepEqual(repeatedSelectors('a.css', '.a {} .b {} @media (x) { .a {} }'), [])
  assert.equal(repeatedSelectors('a.css', '.a {}\n.b {}\n.a {}').length, 1)
  assert.deepEqual(repeatedSelectors('a.css', '@import "b"; .a {} .a, .b {}'), [])
})
test('classes and styles belong together', () => {
  const found = classRules([['a.css', '.used {} .left {}']], [['a.tsx', '<i class="used gone" />']])
  assert.deepEqual(found, ['a.tsx:1 class "gone" has no style', 'a.css:1 .left is not used'])
})
test('every primitive is on the component page', () => {
  const primitives = [['Button.tsx', 'export function Button() {}\nexport function icon() {}']]
  assert.deepEqual(missingFromCatalogue(primitives, '<Button />'), [])
  assert.equal(missingFromCatalogue(primitives, '<Buttons />').length, 1)
  assert.deepEqual(missingFromCatalogue(primitives, '', ['Button']), [])
})
test("the game's copy has the same numbers", () => {
  const engine = '.a { height: 1px; } @media (x) { .a { height: 2px; } } .a[data-b="c"] { gap: 0; }'
  assert.deepEqual(declarations(engine, '.a'), { height: '1px' })
  assert.deepEqual(parity(engine, '.b { height: 1px }', [['.a', '.b', ['height']]]), [])
  assert.equal(parity(engine, '.b { height: 3px }', [['.a', '.b', ['height']]]).length, 1)
  assert.deepEqual(declarations(".a[data-b='c'] { gap: 0; }", '.a[data-b="c"]'), { gap: '0' })
})
```

**Verify**: `node --test engine/design-rules.test.mjs` → `pass 6`, `fail 0`.

### Step 2: Compare the two in `verify:ds`

In `engine/verify-design-system.mjs`, import `parity` from `./design-rules.mjs` and add before the final `console.log`:

```js
const look = ['border-color', 'background', 'color']
/** The controls the game copies, and what has to be the same. */
const copies = [
  ['.button', '.tool-button', ['gap', 'height', 'padding', 'border', 'background', 'color']],
  ['.button[data-size="icon-sm"]', '.tool-button[data-icon]', ['width', 'height', 'padding']],
  ['.button[data-variant="primary"]', '.tool-button[data-variant="primary"]', look],
  ['.button[data-variant="warn"]', '.tool-button[data-variant="warn"]', look],
  ['.button[data-variant="ghost"]', '.tool-button[data-variant="ghost"]', look],
  ['.seg', '.tool-choice', ['padding', 'border', 'background']],
  ['.seg .button', '.tool-choice .tool-button', ['height', 'padding']],
  ['.sl', '.tool-sl', ['grid-template-columns', 'gap', 'height']],
  ['.num-box', '.tool-num', ['height', 'border', 'background']],
  ['.check', '.tool-check', ['gap', 'min-height']],
  ['.section-head', '.tool-head', ['gap', 'height']],
  ['.secin', '.tool-body', ['gap']],
]
assert.deepEqual(
  parity(
    read('src/styles/ui.css') + read('src/styles/editor.css'),
    read('../src/components/game-ui/engine-tools.css'),
    copies,
  ),
  [],
)
```

**Verify**: `pnpm --dir engine run verify:ds` → fails, and lists rules in `.tool-*`.

### Step 3: Make the copy the same

Go through that list and copy the engine's value into `engine-tools.css`, token included, for example `height: var(--e-control);`. Never change the engine to match the copy.

Then, by hand:

- `.tools`: `font: 500 var(--e-text) / 1.5 var(--font-sans);`
- `.tool-section:nth-child(even of .tool-section)`: `--band: var(--e-band);`
- `.tool-note`: `font-size: var(--e-text-small);`
- Icons: `var(--e-icon)`. Disabled: `opacity: var(--e-disabled)`.
- Focus: `outline-offset: -2px` for `.tool-button`. A slider and a checkbox keep `1px`: a ring inside them can't be seen.
- On, after `.tool-choice .tool-button[aria-pressed='true']`:

```css
.tool-button[aria-pressed='true'] {
  background: var(--e-on);
  color: var(--foreground);
}
.tool-button[aria-pressed='true'] svg {
  color: var(--e-mark);
}
```

- Press, with `transition: transform 100ms` on `.tool-button`, and none of it under `prefers-reduced-motion: reduce`:

```css
.tool-button:enabled:active {
  transform: scale(0.97);
}
```

In `EngineToolsUi.tsx`, `ToolCheck` puts the `<input>` before `{props.label}`, and `.tool-check` loses `justify-content: space-between`.

**Verify**: `pnpm --dir engine run verify:ds` → verified. `pnpm verify:ds` → exit 0.

### Step 4: The readouts

In `EngineTools.tsx`, replace the `<div class="grid w-56 …">` with a `<dl>` in the same order and with the same values:

```tsx
<div class="tools tool-readouts">
  <dl class="tool-pairs">
    <dt>route</dt>
    <dd>{location().pathname}</dd>
    {/* …the other six pairs */}
  </dl>
</div>
```

```css
.tool-readouts {
  width: 224px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--card-foreground);
}
```

**Verify**: `grep -c 'font-mono' src/components/game-ui/EngineTools.tsx` → `0`.

### Step 5: Check everything

**Verify**: `pnpm exec vp fmt engine/*.mjs src/components/game-ui`, then `git status` shows only in-scope files (restore others the formatter touched), then `pnpm gate --build` → `All green`.

## Test plan

`engine/design-rules.test.mjs` covers `declarations` and `parity`. To see the check work, change `--e-label` in `.tool-sl` to `80px`, run `verify:ds`, see it fail, and undo it.

## Done criteria

- [ ] `verify:ds` compares all twelve pairs and passes
- [ ] `node --test engine/design-rules.test.mjs` passes
- [ ] `pnpm gate --build` is green

## STOP conditions

- A custom property that starts with `--e-` has no value inside the slotted tools.
- A pair can't be equal because the game's markup differs. Report it; do not drop the pair.

## Maintenance notes

A new `Tool*` control needs a line in `copies`. If the game moves to the engine's Solid version, delete the copy and import the engine's components instead.
