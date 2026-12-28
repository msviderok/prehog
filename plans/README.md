# Implementation plans

Written by the improve skill on 2026-12-28 against commit `88cb0d9`. Topic: consistency of the engine's design system, nothing else. Each executor reads its plan fully before starting, honours its STOP conditions, and updates its row when done.

## Order and status

| Plan                               | Title                                              | Priority | Effort | Depends on | Status |
| ---------------------------------- | -------------------------------------------------- | -------- | ------ | ---------- | ------ |
| [001](001-remove-dead-ui.md)       | Remove the UI nobody renders                       | P2       | S      | none       | DONE   |
| [002](002-button-tokens-states.md) | One button, one size scale, one "on" state         | P1       | M      | 001        | DONE   |
| [003](003-shared-components.md)    | A component for every pattern that repeats         | P1       | M      | 002        | DONE   |
| [004](004-move-the-screens.md)     | Every screen uses the shared components            | P1       | L      | 003        | DONE   |
| [005](005-tidy-the-stylesheet.md)  | Each rule stands once, under an honest name        | P2       | M      | 004        | DONE   |
| [006](006-match-the-games-copy.md) | The game's tools look like the engine's            | P2       | M      | 005        | DONE   |
| [007](007-rulebook-and-check.md)   | A rulebook, a component page and a strict check    | P1       | M      | 006        | DONE   |
| [008](008-benchmark.md)            | Measure whether different models build the same UI | P2       | M      | 007        | DONE   |

Status values: TODO, IN PROGRESS, DONE, BLOCKED (with a reason), REJECTED (with a reason).

Run them one after the other, on one branch. They edit the same files.

## Decisions by the maintainer, 2026-12-28

- All thirteen findings are planned.
- Icon buttons are 28px in bars and forms and 24px in headers and rows, always with a 14px icon.
- "On" is a grey fill with a teal icon. Pause stays amber.

## Considered and left out

- **Replacing the hand-built `ContextMenu` with ui-sdk's menu**: it works, `main.tsx` depends on its events, and features only see its props.
- **One height for all form controls**: 26px for numbers and 28px for text is deliberate and is now written down.
- **Tokens for paddings**: too many one-off values on the canvas for little gain.
- **The palette in `theme.css`**: consistent already, and protected by a hash.
- **`logic/library-filter.ts` and `logic/attribution.ts`**: used only by their tests, but not UI.
- **Component tests in a browser**: the engine has no setup for them. Worth its own plan.
