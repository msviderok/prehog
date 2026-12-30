# Prehog Design System

**Status:** Locked for the 2-week ship sprint. Do not introduce new surface palettes, fonts, or ad-hoc radius/shadow values until the playable loop ships.

**North Star:** "A playable field notebook" — charcoal HUD chrome, warm reading paper, mustard scenery ribbons, `Space Grotesk` body (`13–14px` HUD, `16–20px` reading), `Grandstander` display, hard-offset ink shadows.

## Surfaces (`data-surface`)

- `hud` (default/omitted): dark charcoal tools, dropdowns, inputs, standard dialogs.
- `paper` / `notebook`: reading cards, `Prose` (`.typeset`).
- `scenery`: world popovers, markers, keycap prompts, game controls (`game-ui/chrome.css`).
- Chats/calls share one chunky sage handheld look (`chrome.css`, `windows.css`, `phone.css`, `deck-controls.css`).

## Layout & UX Decisions

- Viewport shape selects layout (`framing.ts`): taller-than-wide = **Split screen** (street 52%, console deck ≥236px below); else **Full screen**. Opening deck panels never resizes the street.
- Deck touch targets ≥44px, fit 320px width; pad buttons never steal keyboard focus.
- Phone (`game-ui/phone/`): overlays right side on wide screens (`phoneCover` shifts camera, street dims 22%), full screen on split screens. Tab/P/M open; Esc goes back then closes.
- iHog Doo-Oh (`duo.ts`, `DuoCase.tsx`): real foldable proportions, buttons in a strip on the screen's right. Unfolds only for sites, with `HogBrowser` (`StageSite.tsx`). Without room (split screens, under 640px wide or 481px tall) it is a plain phone.
- All other phones turn on their side for a site where the Doo-Oh would have room to open (`land.ts`, `LandCase.tsx`, `land.css`): the whole body turns, the chin ends up on the right, the site stays upright. Without room they show the narrow `Browser.tsx`.
- Limelight (`Limelight.tsx`): darkens street except the encounter target (`light`: `outline` | `bright` | `parts` | `none`). Run `node scripts/trace-outlines.mjs` when outlined art changes.
- `/application` reuses street markers, light, bubbles, and names; no copied pictures (`cuts.ts`).
- Automated contrast, surface-reset, overlay `data-surface`, font-role, `ui/` boundary, reduced-motion, `transition-all`, bare `text-muted`, phone 16px+ text-field, and coarse-pointer icon-button tap-area checks live in `scripts/verify-design-system.mjs` (`pnpm verify:ds`).

## Brand & Illustrations

Use the PostHog brand guide for illustrations, crests, logos, badges, and brand reference: [`https://brand.posthog.com/llms.txt`](https://brand.posthog.com/llms.txt) (full docs: `llms-full.txt`, machine-readable index: `catalog.json`, MCP server: `https://brand.posthog.com/mcp`).

- **Hoggies (184):** `https://brand.posthog.com/hoggies/{slug}.svg` (or `.png`; numbered variants use `{slug}-{variant}`) — list & tags in `hoggies.md`.
- **Crests (59):** `https://brand.posthog.com/crests/{slug}.svg` and `-mini.svg` (or `.png`) — list in `crests.md`.
- **Logos & badges:** `https://brand.posthog.com/logo/{id}.svg` (`logo.md`; never put `posthog-logo` on dark backgrounds — use `posthog-logo-white`) and `badges.md`.
- **Colors & fonts (reference):** `colors.md`, `fonts.md` (RoundHog), `marketing-assets.md`. UI surfaces and fonts in this repo stay governed by the locked section above.
- **Usage:** Prefer local static SVGs (no auth, CORS enabled) over hotlinking; this repo uses SolidJS, so use the static files or raw SVG strings rather than React components from `@posthog/brand`.
- **License:** The PostHog logo may be used to refer to PostHog under the logo guidelines. Hoggies, crests, fonts, colors, and `@posthog/brand` code are PolyForm Strict 1.0.0.
