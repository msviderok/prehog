# Prehog

- Keep normal dev in `/Users/msv/codeforfun/prehog` (port 3000); never start a dev server in a git worktree.
- Run `pnpm gate` once after edits (`--build` adds the production build). It runs format, lint, types, tests, `verify:ds`, `verify-convex`, and `engine` checks side by side.
- Look at the running game with `pnpm look --at <id|all> --size desktop,phone` (`--eval` for queries; import `launch`, `open`, `stand`, `settled`, `cases` from `scripts/game.mjs` for longer checks) or `dispatchEvent(new CustomEvent('prehog:teleport', { detail: 'encounter-wardrobe', cancelable: true }))`.
- UI intent: `DESIGN.md` (`engine/DESIGN.md` for `engine/`). Domain terms & ADRs: `GLOSSARY.md`, `docs/adr/`.
- Before using `ui-sdk` in `engine/`, follow the `ui-sdk` skill (`.agents/skills/ui-sdk/SKILL.md`) and read `engine/node_modules/@ui-sdk/solid/docs/llms.txt`; to build a new component, also search `engine/node_modules/@ui-sdk/solid/docs/core.md` by heading and read `rendering.md` next to it.
- Replies: 2–4 short sentences (≤120 words) unless asked. Put user questions in `AskUserQuestion`, recommended first. State what you didn't check. Undo only your own changes.
- Mockups run in T3 Code `<iframe sandbox="allow-scripts" srcdoc>`: update DOM first, wrap `history.replaceState`/`localStorage`/`location` in `try {} catch {}`.
- Shell: `pnpm dlx`/`vpx` instead of `npx`, quote globs (`--include='*.ts'`), prefix dash folders (`./-components`), Playwright needs `chromium.launch({ channel: 'chrome' })`, ImageMagick needs `-font /System/Library/Fonts/Helvetica.ttc`, and `t3_background_wait` takes the real returned task ID.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
