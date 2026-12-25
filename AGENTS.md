## Workspace / Worktrees

Never start a dev server in a git worktree—keep normal development directly in `/Users/msv/codeforfun/prehog` so the single dev server on port 3000 picks up changes. Isolated git worktrees without a dev server are allowed when needed (benchmarks, parallel isolation).

## Checks

Run `pnpm gate` once when a change is done, instead of `vp check`, `tsc`, `vp test` and `verify:ds` one after another. It runs them all side by side, engine included, and prints the full output of whatever failed. `--build` adds the production build.

## UI & Docs

- For UI work, read `DESIGN.md` first and respect its locked surfaces, tokens, and layer boundaries.
- Issues live under `.scratch/` (`docs/agents/issue-tracker.md`); canonical triage labels in `docs/agents/triage-labels.md`; domain docs (`GLOSSARY.md`, `docs/adr/`) in `docs/agents/domain.md`.

## Looking at the Game

- Take pictures with `pnpm look --at wardrobe,pet --size desktop,phone` (`--at all` for every encounter, `--eval` for a question). Don't write another Playwright harness, and don't walk the player somewhere only to look.
- For a longer check, import `launch`, `open`, `stand`, `settled` and `cases` from `scripts/game.mjs`. Put independent checks in `cases`, which runs them side by side.
- In any other browser on the dev server, `dispatchEvent(new CustomEvent('prehog:teleport', { detail: 'encounter-wardrobe', cancelable: true }))` puts the player there.

## Replies

- Phone replies, even walkthroughs. Answer first in 2–4 short sentences (about 50 words, 120 max). One file. Skip side findings and follow-up offers. Longer only on request.
- Every question to the user goes through `AskUserQuestion`, the recommended option first. Never write questions as text: the user answers on a phone.
- Say what you didn't check. Undo only your own changes; the tree holds other people's work.

## Before You Say It's Done

1. Check each request. For stuck UI, replay the transition and its reverse. Check the whole scene for lingering effects, even after the obvious symptom disappears.
2. Run `pnpm gate` after the last edit.
3. UI: look at it in both sizes (`pnpm look --size desktop,phone`), or say that you didn't. Text fields are 16px or larger on phones, or iOS zooms in.

## Mockups

The user opens them in T3 Code, inside `<iframe sandbox="allow-scripts" srcdoc>`. `history.replaceState`, `localStorage` and `location` changes throw there and stop the script. Change the page first, then save the state inside `try {} catch {}`.

## Shell

- `npx` fails here (EBADDEVENGINES): `pnpm dlx <package>` or `vpx`.
- Quote globs: `--include='*.ts'`. zsh doesn't start the command otherwise, and nothing found looks like nothing there.
- Folders like `-components`: write `./-components`.
- A Playwright script of your own needs `chromium.launch({ channel: 'chrome' })`, its own browser isn't installed.
- ImageMagick has no default font: `-font /System/Library/Fonts/Helvetica.ttc` with every label.
- `t3_background_wait` takes the ID from the result of the background command. Start the command first, never pass a placeholder.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
