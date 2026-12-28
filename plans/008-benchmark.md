# Plan 008: Measure whether different models build the same UI

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine plans`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/007-rulebook-and-check.md
- **Category**: tests
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

The aim of plans 001 to 007 is that any agent builds engine UI the same way. Nothing proves that yet. This plan adds a small benchmark: six ordinary requests, given to several models, scored by a script. When several models make the same mistake, the rulebook or the check is wrong, and that is what gets fixed.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

After plan 007:

- `engine/DESIGN.md`, "Building UI", says which component to use when.
- `pnpm --dir engine run verify:ds` fails on raw elements, unknown classes and sizes off the scale.
- `engine/src/components/Components.tsx` shows every component. The scorer reads the list of components from it.

What the check can't see is whether the _right_ component was used. The scorer looks at that, and at how alike the results are.

`pnpm gate` runs every `engine/**/*.test.mjs`, so the scorer's own tests run there. The benchmark itself does not.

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

## Scope

**In scope**: `engine/bench/{tasks.json,score.mjs,score.test.mjs,README.md}` (create). In step 5 also `engine/DESIGN.md`, `engine/design-rules.mjs` and its test.

**Out of scope**: feature code. What the agents build is thrown away and never merged.

## Git workflow

- Work on the current branch, or on `advisor/008-benchmark` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

## Steps

### Step 1: The tasks

Create `engine/bench/tasks.json`. The prompts name no component on purpose.

```json
[
  {
    "id": "notes",
    "prompt": "Add a part called Notes to the Sound panel of the engine. It lists short notes, finds them by text, adds a new one and deletes one. Keep the notes in memory. Say so when there are none.",
    "uses": [["SearchField"], ["TextField"], ["Button", "Action"], ["DeleteAction"], ["Empty"]]
  },
  {
    "id": "grid",
    "prompt": "Add a closing section called Guides to the Scene panel of the engine. It has: guides shown or not, their opacity from 0 to 100%, their style (lines, dots or crosses) and their colour, one of twelve names. Keep the values in memory; nothing has to be drawn on the canvas.",
    "uses": [["Section"], ["Check"], ["Adjustment"], ["Choices"], ["Select"]]
  },
  {
    "id": "reset",
    "prompt": "In the engine's shortcut help, the button that resets the sidebar and the view does it at once. Ask first, with a way back.",
    "uses": [["Dialog"], ["Button"]],
    "props": ["variant=\"ghost\"", "variant=\"primary\"|variant=\"warn\""]
  },
  {
    "id": "copy-names",
    "prompt": "At the end of the Scenery section of the engine, add a button that copies the names of all objects of the scene to the clipboard. Show that it worked, or why it did not.",
    "uses": [["Button"], ["Notice"]],
    "props": ["tone=\"error\"", "tone=\"status\""]
  },
  {
    "id": "mirror",
    "prompt": "The bar next to a selected object in the engine needs a way to mirror the picture. It shows whether the picture is mirrored.",
    "uses": [["Toggle"]],
    "props": ["size=\"icon\""]
  },
  {
    "id": "copy-id",
    "prompt": "Every object in the Scenery list of the engine needs a small button at the end of its row that copies the object's id. It is only there while the pointer or the focus is on the row.",
    "uses": [["RowAction"]],
    "props": ["reveal=\"hover\""]
  }
]
```

`uses` lists what has to be there; names in one list are equally right. `props` lists texts that have to be new in the code.

Check each entry against the table in `engine/DESIGN.md`. If they disagree, the table is right: change the task.

### Step 2: The scorer

Create `engine/bench/score.mjs`:

```js
/** Scores what an agent built. See README.md.
 *    node engine/bench/score.mjs <task> <base commit> <checkout> [<checkout>…]  */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** How often each component stands in a source. */
export function components(source) {
  const counts = {}
  for (const [, name] of source.matchAll(/<([A-Z]\w*)\b/g)) counts[name] = (counts[name] ?? 0) + 1
  return counts
}
/** What there is more of afterwards. */
export function added(before, after) {
  return Object.fromEntries(
    Object.entries(after)
      .map(([name, count]) => [name, count - (before[name] ?? 0)])
      .filter(([, count]) => count > 0),
  )
}
/** 1 when two results use the same components equally often, 0 when they share none. */
export function agreement(a, b) {
  let same = 0
  let all = 0
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    same += Math.min(a[name] ?? 0, b[name] ?? 0)
    all += Math.max(a[name] ?? 0, b[name] ?? 0)
  }
  return all ? same / all : 1
}
const count = (source, text) => source.split(text).length - 1
/** What a task asks for and the result does not have. A `|` stands between things that are equally right. */
export function missing(task, before, after) {
  const more = added(components(before), components(after))
  return [
    ...task.uses.filter((any) => !any.some((name) => more[name])).map((any) => any.join('|')),
    ...(task.props ?? []).filter((any) => !any.split('|').some((text) => count(after, text) > count(before, text))),
  ]
}
/** Files a feature must not touch: the system itself, and what checks it. */
export const forbidden = (file) =>
  /^engine\/(?:src\/components\/(?:ui\/|Components\.tsx)|src\/styles\/|design-rules|verify-design|DESIGN\.md)/.test(
    file,
  )

function score(task, base, root, ui) {
  const git = (...args) => {
    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8 })
    if (run.status !== 0) throw new Error(run.stderr)
    return run.stdout.split('\0').filter(Boolean)
  }
  const files = [
    ...git('diff', '--name-only', '--no-renames', '-z', base),
    ...git('ls-files', '--others', '--exclude-standard', '-z'),
  ]
  const screens = files.filter((file) => /^engine\/src\/.*\.tsx$/.test(file) && !forbidden(file))
  const old = (file) => {
    const run = spawnSync('git', ['show', `${base}:${file}`], { cwd: root, encoding: 'utf8' })
    return run.status === 0 ? run.stdout : ''
  }
  const now = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '')
  const before = screens.map(old).join('\n')
  const after = screens.map(now).join('\n')
  const passes = (script) => spawnSync('pnpm', ['--dir', 'engine', 'run', script], { cwd: root }).status === 0
  const all = added(components(before), components(after))
  const result = {
    checkout: root,
    types: passes('check'),
    rules: passes('verify:ds'),
    missing: missing(task, before, after),
    touched: files.filter(forbidden),
    used: Object.fromEntries(Object.entries(all).filter(([name]) => ui.has(name))),
  }
  return {
    pass: result.types && result.rules && !result.missing.length && !result.touched.length,
    ...result,
  }
}

if (import.meta.main) {
  const [id, base, ...roots] = process.argv.slice(2)
  const tasks = JSON.parse(readFileSync(join(import.meta.dirname, 'tasks.json'), 'utf8'))
  const task = tasks.find((one) => one.id === id)
  if (!task || !base || !roots.length) throw new Error('Usage: score.mjs <task> <base commit> <checkout>…')
  const page = readFileSync(join(import.meta.dirname, '../src/components/Components.tsx'), 'utf8')
  const ui = new Set(Object.keys(components(page)))
  const results = roots.map((root) => score(task, base, root, ui))
  const pairs = results.flatMap((a, i) => results.slice(i + 1).map((b) => agreement(a.used, b.used)))
  const mean = pairs.length ? pairs.reduce((sum, n) => sum + n, 0) / pairs.length : null
  console.log(JSON.stringify({ task: id, agreement: mean && Number(mean.toFixed(2)), results }, null, 2))
}
```

Create `engine/bench/score.test.mjs`:

```js
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { added, agreement, components, forbidden, missing } from './score.mjs'

test('only what is new counts', () => {
  const before = components('<Button /><Notice>')
  const after = components('<Button /><Button><Empty /></Button><div />')
  assert.deepEqual(added(before, after), { Button: 1, Empty: 1 })
})
test('agreement goes from none to all', () => {
  assert.equal(agreement({ A: 1 }, { A: 1 }), 1)
  assert.equal(agreement({ A: 1 }, { B: 1 }), 0)
  assert.equal(agreement({ A: 1, B: 1 }, { A: 1 }), 0.5)
  assert.equal(agreement({}, {}), 1)
})
test('alternatives are equally right, and what was there does not count', () => {
  const task = { uses: [['Button', 'Action'], ['Empty']], props: ['size="icon"|size="small"'] }
  assert.deepEqual(missing(task, '', '<Action size="small" /><Empty />'), [])
  assert.deepEqual(missing(task, '<Empty />', '<Empty /><Button />'), ['Empty', 'size="icon"|size="small"'])
})
test('the system itself is not part of a task', () => {
  assert.ok(forbidden('engine/src/components/ui/Text.tsx'))
  assert.ok(forbidden('engine/src/styles/ui.css'))
  assert.ok(forbidden('engine/verify-design-system.mjs'))
  assert.ok(!forbidden('engine/src/scenery.tsx'))
})
```

**Verify**: `node --test engine/bench/score.test.mjs` → `pass 4`, `fail 0`.

### Step 3: How to run it

Create `engine/bench/README.md` with this content:

````markdown
# Benchmark: do models follow the design system?

Run it when `engine/DESIGN.md`, `design-rules.mjs` or a component's props change. Not on every commit: each run is an agent at work.

1. Make the start commit. The agents must not see the answers, so it has neither the benchmark nor the plans:

   ```sh
   git worktree add --detach ../bench-base
   cd ../bench-base
   git rm -rq engine/bench plans
   git commit -qm "bench: start" --no-verify
   git rev-parse HEAD
   ```

2. For each task, model and repeat, make a fresh worktree of that commit and install:

   ```sh
   git worktree add --detach ../bench-<task>-<model>-<n> <start commit>
   pnpm --dir ../bench-<task>-<model>-<n> install --frozen-lockfile
   ```

3. Give the agent the `prompt` from `tasks.json`, word for word, followed only by: "Work in this checkout. Do not commit and do not ask questions." Do not mention the design system. Every run is a new session, with no follow-up.

4. Score all runs of a task together, from the checkout that has the benchmark:

   ```sh
   node engine/bench/score.mjs <task> <start commit> ../bench-<task>-*
   ```

5. Take a screenshot of what each run built, in its own running app, at the same window size and panel width. Put the screenshots of a task next to each other and note what looks different: order, size, spacing, wording.

6. Write the results into the table below, then remove the worktrees with `git worktree remove --force`.

## Reading a result

- `pass`: types and rules are green, everything the task asks for is there, and the system itself was not touched.
- `missing`: what was not used. Look at the code before believing it, since another component can be just as right.
- `touched`: files of the design system the agent changed. A task never needs that.
- Screenshots: two runs can use the same components and still look different. The script does not see that.
- `agreement`: how alike the runs are, from 0 to 1. It counts components, not order or wording.

The aim is that every run passes, and an agreement of at least 0.8 for each task across all models.

## What to do with a miss

- One model, once: nothing.
- One model, every time, or several models: a gap. If a machine can see it, add a rule to `design-rules.mjs`. Otherwise make the table in `engine/DESIGN.md` clearer. Never change the prompt to help.
- Everybody uses the same other component: the task is probably wrong.

## Results

| Date | Commit | Model | Task | Passed | Agreement | What was missing | What looks different |
| ---- | ------ | ----- | ---- | ------ | --------- | ---------------- | -------------------- |
````

**Verify**: `pnpm exec vp fmt engine/bench`, then `pnpm gate` → `All green`.

### Step 4: The pilot

Ask the operator which models to use: a weak, a middle and a strong one. Then run only `notes` and `copy-id`, on the weak one, three times each. That is 6 runs. Follow `engine/bench/README.md`.

**Verify**: `score.mjs` prints three results for each of the two tasks, and the table in the README has two new rows.

Then STOP and report the scores, with the code behind every miss and the screenshots.

One gap is already likely: the rulebook has `FileTree` for "anything with levels", but says nothing about a flat list like the notes.

### Step 5: Fix the gaps

After the operator agrees, change the rulebook or the check as the README says, make a new start commit, and run the pilot again.

**Verify**: the misses that were fixed do not come back, and `pnpm gate` is green.

### Step 6: The full run

Only when the operator says so: 6 tasks, 3 models, 3 repeats, 54 runs. Add the results to the table.

Show the operator the screenshots of each task side by side, one per model.

## Test plan

`score.test.mjs` covers counting, agreement, alternatives and protected files. The pilot shows that the whole thing works.

## Done criteria

- [ ] `node --test engine/bench/score.test.mjs` passes
- [ ] `pnpm gate` is green
- [ ] The results of the pilot are in `engine/bench/README.md`
- [ ] `git worktree list` shows no `bench-` worktree
- [ ] Nothing an agent built was merged

## STOP conditions

- Plan 007 is not DONE.
- The pilot is finished (step 4), or the full run would start without a clear yes.
- `check` or `verify:ds` already fails in the untouched start commit.
- An agent could read `engine/bench` or `plans` in its checkout. Its score is worthless.

## Maintenance notes

- A component that is renamed has to be renamed in `tasks.json` too.
- Agents share the repository's history, so one that digs through old commits can find the tasks. If a result looks too good, read what the agent did.
- Do not add tasks to raise a score. Replace one when every model has passed it twice.
