# Engine styling experiment

Reference commit `fc2622d02cdc93c115cc8f57f298d29ee3e69a9e`. Keep the incumbent unchanged. Compare complete engine-owned editor ports with Tailwind 4.3.5 and StyleX 0.19.2, pinned from the stable registry tags. Keep Solid, the Shadow DOM, component APIs, tokens, fonts, SDK layers, scene, and game-owned slot implementations fixed. Audit fallback selectors and reasons. No aggregate score. The owner chooses after reviewing the evidence.

## Acceptance before agent work

1. Record Chrome version, machine, viewport, DPR, fonts and fixture. Repeat the CSS reference to detect nondeterminism. Compare decoded RGBA pixels without tolerance or masks after fonts, images, and motion settle. Require **zero** changed pixels for every panel, dialog and shared control at 256 and 480 px rail widths, including hover, focus, pressed and game-supplied content. A missing case is unverified. Keep failing ports out of agent runs until fixed.
2. Separately compare motion endpoints, durations, easing, keyboard and reduced motion. Exercise real interactions including focus and dismissal.
3. In pinned Chrome measure open, switching panels, scrolling, resizing and dragging. Report normal and 4× CPU slowdown separately, including style recalculation and frame intervals over 16.7 ms. Distinguish browser work from test driver time.
4. Time clean engine builds in fresh processes and edit through first visible update. Report total output raw, gzip and Brotli, plus styling dependencies. Include inline CSS in JS exactly once. Preserve individual observations and label small samples.
5. On each qualifying version run the same six unseen tasks in fresh contexts using GPT-6.3 Astra at medium effort, once each. No feedback or repairs. Rotate task order, hide tasks and scoring from workers. Use identical starting content, equivalent instructions and the same tool access. Record elapsed time and tokens when exposed. Grade behavior, visual result and system conventions separately. Review diffs for duplication, locality, token reuse and readability alongside changed file and line counts. One attempt cannot establish consistency.

## Held-out briefs and checks

- Feature. Add a filter for selected scenery only, with a count and clear action. Check selection changes, empty state and keyboard use. Reuse controls.
- Feature. Add an in-memory list of favorite sounds with removal and a count. Check duplicates, empty state and toggling between tabs. Reuse controls.
- Component. Add a labeled three-level intensity indicator and show all levels in Components. Check non-color cues, accessible label and narrow layout.
- Component. Add a compact two-line asset summary with optional thumbnail. Check missing image, long title, truncation and accessible text in Components.
- System. Add a compact density option for form rows and list rows. Check both widths, default appearance, alignment and token reuse.
- System. Introduce a shared invalid-field treatment for text and numeric fields. Check focus, error text, accessible association and unaffected valid controls.

Only the last four tasks may change the design system. For all tasks compare the default reference outside intended changes and check types and component contracts. Keep these briefs outside worker checkouts.

## Reproduce this run

Open [the standalone report](benchmark.html) for results, source diffs and screenshots. No server or login is needed. From the repository root run `pnpm install --frozen-lockfile`, then use the following commands.

```sh
cd engine/bench/styles
pnpm --ignore-workspace install --frozen-lockfile
node make.mjs
node slots.mjs
node check.mjs
node motion.mjs
node builds.mjs
node runtime.mjs
```

The build materializes three disposable copies in `.scratch` and rewrites them on each run. Use a fresh directory for workers. Run `node trials.mjs "$TRIALS"` with an unused absolute path, give each worker only its own engine folder and the first sentence of the corresponding brief above, then run the commands below. For the asset summary, also request examples in Components.

```sh
node grade.mjs "$TRIALS" css{1..6} tailwind{1..6} stylex{1..6}
node report.mjs
```

Review the new diffs and update the hand-graded notes in the report generator before publishing another run. The report requires matching reference images and motion results. It embeds all evidence needed to inspect this run, so rerunning agents is optional.

## Scope of the evidence

The migration script preserves the editor's semantic class names and attaches utility or compiled atomic classes through a shared helper. The StyleX adapter emits left-to-right rules in declaration order. The Tailwind adapter uses utilities directly for simple classes and applies utilities inside contextual selectors. Each generated port includes a fallback inventory. Counts describe these adapters, not theoretical library limits. Dynamic geometry stays inline.

The fixture runs the real bundle in pinned Chrome with an in-memory scene, an isolated library, a fixed game readout and the game's actual tool primitives with sample values. A test-only hook invokes the credit dialog. The snapshots cover 34 states at each width, including representative hover, focus and pressed interactions. They do not prove parity for every interaction combination, every animation or a signed-in game. Motion is sampled on buttons and a select. Clean builds use fresh processes with an installed toolchain. Edit time includes rebuild, remount and two animation frames, excluding network and file watching.

The 18 independent submissions ran in availability-based batches. The first three Tailwind workers hit a direct-entry initialization error in the generated harness. The imported build succeeded. The harness was fixed centrally and every submission was independently built, type-checked and exercised without a repair round. Token usage and comparable per-worker times were unavailable. Source counts exclude documentation and generated CSS output. No architecture decision has been recorded pending the owner's choice.
