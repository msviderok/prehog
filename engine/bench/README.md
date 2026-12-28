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

| Date       | Commit  | Model         | Task       | Passed | Agreement | What was missing                                              | What looks different                                         |
| ---------- | ------- | ------------- | ---------- | ------ | --------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| 2026-12-28 | fc04cc5 | Gemini Helium | notes      | yes    | 1         | nothing                                                       | New note on top; "No notes"; the tab before Mix              |
| 2026-12-28 | fc04cc5 | GPT-6.2 Sol   | notes      | no     | 1         | changed `.pair` in `editor.css`                               | "No notes yet", without a margin; the list from edge to edge |
| 2026-12-28 | fc04cc5 | Sonnet 5.6    | notes      | yes    | 1         | nothing                                                       | The button under the field, full width                       |
| 2026-12-28 | fc04cc5 | Gemini Helium | copy-id    | yes    | 1         | nothing                                                       | The button first in the row; a tick after the click          |
| 2026-12-28 | fc04cc5 | GPT-6.2 Sol   | copy-id    | no     | 1         | `reveal="hover"`, built with its own CSS                      | nothing                                                      |
| 2026-12-28 | fc04cc5 | Sonnet 5.6    | copy-id    | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | 313c1b2 | Gemini Helium | notes      | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | 313c1b2 | GPT-6.2 Sol   | notes      | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | 313c1b2 | Sonnet 5.6    | notes      | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | 313c1b2 | Gemini Helium | copy-id    | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | 313c1b2 | GPT-6.2 Sol   | copy-id    | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | 313c1b2 | Sonnet 5.6    | copy-id    | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | ee64098 | Gemini Helium | grid       | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | ee64098 | GPT-6.2 Sol   | grid       | yes    | 1         | nothing                                                       | White at first, the others Teal                              |
| 2026-12-28 | ee64098 | Sonnet 5.6    | grid       | no     | 1         | added Guides to the list of sections in `DESIGN.md`; harmless | nothing                                                      |
| 2026-12-28 | ee64098 | Gemini Helium | reset      | yes    | 0.83      | nothing                                                       | A sentence about what is reset                               |
| 2026-12-28 | ee64098 | GPT-6.2 Sol   | reset      | yes    | 0.83      | nothing                                                       | No sentence, so an empty strip                               |
| 2026-12-28 | ee64098 | Sonnet 5.6    | reset      | yes    | 0.83      | nothing                                                       | A longer sentence                                            |
| 2026-12-28 | ee64098 | Gemini Helium | copy-names | yes    | 0.73      | nothing                                                       | "Copy names", full width, at the bottom                      |
| 2026-12-28 | ee64098 | GPT-6.2 Sol   | copy-names | no     | 0.73      | a class of its own in `editor.css` instead of `secin`         | "Copy object names", narrow, right under the list; no tick   |
| 2026-12-28 | ee64098 | Sonnet 5.6    | copy-names | yes    | 0.73      | nothing                                                       | "Copy all names", full width, at the bottom                  |
| 2026-12-28 | ee64098 | Gemini Helium | mirror     | yes    | 1         | nothing                                                       | Before the depth button, the others after it                 |
| 2026-12-28 | ee64098 | GPT-6.2 Sol   | mirror     | yes    | 1         | nothing                                                       | nothing                                                      |
| 2026-12-28 | ee64098 | Sonnet 5.6    | mirror     | yes    | 1         | nothing                                                       | nothing                                                      |

One run each, at the default effort of each model.

- Round 1 (`fc04cc5`): [notes](results/2026-12-28-notes.png), [copy-id](results/2026-12-28-copy-id.png). It found gaps in the rulebook: `reveal`, a field with its button, the text of an empty list, where new things go, and what shows that copying worked.
- Round 2 (`313c1b2`), after those were filled with `AddField`, `CopyAction`, `Empty because` and "What goes where": [notes](results/2026-12-28-round-2-notes.png), [copy-id](results/2026-12-28-round-2-copy-id.png). The notes pictures are the same to the pixel. In copy-id only the thumbnails differ, not the controls.

Round 2 does not show that the rules work for other screens: those components were made because of these same two tasks. Round 3 is for that. The expected components in `tasks.json` also changed between the rounds, the prompts did not.

- Round 3 (`ee64098`), the four tasks nobody had tuned the system for: [grid](results/2026-12-28-round-3-grid.png), [reset](results/2026-12-28-round-3-reset.png), [copy-names](results/2026-12-28-round-3-copy-names.png), [mirror](results/2026-12-28-round-3-mirror.png). 10 of 12 passed.

In round 3 the script first failed Gemini and GPT in copy-names for `tone`, which they set with a variable. `tasks.json` accepts that now; GPT still fails for its CSS.

Gaps round 3 found: where a button for a whole section goes, whether a question needs a sentence, and where a new button goes in the bar next to an object. All three are in "What goes where" now, and a `Dialog` without content fails the type check. No round has run since.

Still up to each model in the notes task: whether adding a note clears the search, whether the search is remembered, and whether a row has a tooltip.
