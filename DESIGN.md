# Prehog Design System

**Status:** Locked for the 2-week ship sprint. Do not introduce new surface palettes, fonts, or ad-hoc radius/shadow values until the playable loop ships.

**North Star:** "A playable field notebook" — charcoal HUD chrome, warm reading paper, mustard scenery ribbons, `Space Grotesk` body (`13–14px` HUD, `16–20px` reading), `Grandstander` display, hard-offset ink shadows.

## Surfaces (`data-surface`)

- `hud` (default/omitted): dark charcoal tools, dropdowns, inputs, standard dialogs.
- `paper` / `notebook`: `StageDialog`, reading cards, `Prose` (`.typeset`).
- `scenery`: world popovers, markers, keycap prompts, game controls (`game-ui/chrome.css`).
- Chats/calls share one chunky sage handheld look (`chrome.css`, `windows.css`, `phone.css`, `deck-controls.css`).

## Layout & UX Decisions

- Viewport shape selects layout (`framing.ts`): taller-than-wide = **Split screen** (street 52%, console deck ≥236px below); else **Full screen**. Opening deck panels never resizes the street.
- Deck touch targets ≥44px, fit 320px width; pad buttons never steal keyboard focus.
- Phone (`game-ui/phone/`): overlays right side on wide screens (`phoneCover` shifts camera, street dims 22%), full screen on split screens. Tab/P/M open; Esc goes back then closes.
- iHog Doo-Oh (`duo.ts`, `DuoCase.tsx`): real foldable proportions, buttons in a strip on the screen's right. Unfolds only for sites, with the tour's `HogBrowser`. Without room (split screens, under 640px wide or 481px tall) it is a plain phone.
- Limelight (`Limelight.tsx`): darkens street except the encounter target (`light`: `outline` | `bright` | `parts` | `none`). Run `node scripts/trace-outlines.mjs` when outlined art changes.
- `/application` reuses street markers, light, bubbles, and names; no copied pictures (`cuts.ts`).
- Automated contrast, surface-reset, overlay `data-surface`, font-role, `ui/` boundary, reduced-motion, `transition-all`, bare `text-muted`, phone 16px+ text-field, and coarse-pointer icon-button tap-area checks live in `scripts/verify-design-system.mjs` (`pnpm verify:ds`).
