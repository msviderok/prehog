---
name: Prehog
description: A playable career tour with charcoal controls, reading paper, and hand-inked scenery.
colors:
  primary: "oklch(0.713 0.153 21.68)"
  secondary: "oklch(0.793 0.12 185.6)"
  tertiary: "oklch(0.478 0.094 251.79)"
  hud: "oklch(0.207 0.01 285.49)"
  hud-card: "oklch(0.247 0.013 285.37)"
  hud-ink: "oklch(0.986 0.001 106.42)"
  notebook: "oklch(0.979 0.0123 81.52)"
  mustard: "oklch(0.78 0.141 73.61)"
  ink-border: "oklch(0 0 0)"
  destructive: "oklch(0.57 0.215 25.38)"
  destructive-foreground: "oklch(1 0 0)"
  paper-ink: "oklch(0.16 0.01 285.49)"
  focus: "oklch(0.481 0.096 252.15)"
typography:
  display:
    fontFamily: "Grandstander, sans-serif"
  body:
    fontFamily: "Space Grotesk, sans-serif"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
rounded:
  sm: "4px"
  base: "6px"
  md: "6px"
  lg: "10px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.hud}"
    rounded: "{rounded.base}"
    height: "36px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    rounded: "{rounded.base}"
  keycap:
    backgroundColor: "{colors.notebook}"
    textColor: "{colors.ink-border}"
    rounded: "{rounded.base}"
    height: "48px"
  input-hud:
    backgroundColor: "{colors.hud}"
    textColor: "{colors.hud-ink}"
    rounded: "{rounded.base}"
  paper-card:
    backgroundColor: "{colors.notebook}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.lg}"
  scenery-popover:
    backgroundColor: "{colors.notebook}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.lg}"
---

# Prehog Design System

**Status:** Locked for the 2-week ship sprint. Do not introduce new surface palettes, fonts, or ad-hoc radius/shadow values until the playable loop is shipped.

---

## Overview

**Creative North Star: "A playable field notebook"**

The world invites exploration through hand-inked placards and tactile keycaps. Exhibits open into paper stories and project notes. The controls that float over the street are inked like the signs in it; dense tools stay on charcoal HUD surfaces.

**Key Characteristics:**

- Charcoal HUD controls, warm reading paper, and mustard scenery ribbons.
- Space Grotesk for copy and Grandstander for display.
- Ink borders and hard-offset shadows on paper artifacts and scenery prompts.

## Colors

Prehog uses **three explicit surfaces**. Every container declares or inherits one surface via `data-surface="..."` instead of overriding colors ad-hoc:

| Surface | `data-surface` | Where used | Ground / Ink / Border |
| --- | --- | --- | --- |
| **HUD** (default) | `hud` (or omitted on `:root`) | RTC panel, debug tools, DropdownMenu, Inputs, standard Dialogs | Dark charcoal (`--background` / `--card`), near-white ink (`--foreground`), crisp `1px` dark/subtle borders, `Space Grotesk` (`13–14px`) |
| **Paper / Notebook** | `paper` / `notebook` | `StageDialog`, reading cards, `Prose` (`.typeset`), application notes | Warm paper (`--notebook-bg` / `--ph-light-beige`), ink-black text, `2px` dark borders, hard-offset shadows (`--shadow-sm` / `--shadow-md`) |
| **Scenery** | `scenery` | World Popovers, Markers, Keycap prompts, scene tooltips, and the game's own controls (`ShopWindow`, `ChatsButton`, `PingButton`; shared styles in `game-ui/chrome.css`) | Hand-inked storybook placards: warm notebook cream (`--notebook-bg`), mustard-yellow title ribbon (`--ph-mustard-yellow`), `3px` ink-black borders, hard-offset shadows (`--shadow-md`), `Grandstander` titles + `Space Grotesk` copy + 3D tactile keycaps |

---

## Typography

Only **two web fonts** plus system monospace:
- **HUD & Body (`--font-sans`):** `Space Grotesk`, sans-serif — readable UI chrome, chat, forms, prose body (`13–14px` in HUD, `16–20px` in reading dialogs).
- **Display & Scenery (`--font-display` / `--font-heading`):** `Grandstander`, sans-serif — headings, world markers, keycap prompts, playful titles.
- **Monospace (`--font-mono`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` — code snippets, timestamps, debug readouts.

---

## Layout

StageDialog spreads the narrative and project dossier across two columns when the notebook container has room. At narrower widths they stack in reading order. Keep longer content in the scrollable reading region.

Nothing floats in the corners of the street. On `main`, chats, account and ping are signs in the first building's window (`ShopWindow`). The hogs with tips are pieces of the scene layout (`helperPieces.ts`), and only their speech is an overlay.

Three views fit the street to the screen (`framing.ts`), picked by the shape of the viewport and not by the device. Taller than wide offers Framed window, Full street and Classic; anything else offers Full street and Classic. The small view switcher is always there, and each shape remembers its own choice.

## Elevation & Depth

- **Hard-offset Shadows:** `--shadow-2xs` (`1px`) through `--shadow-2xl` (`16px`), reserved primarily for tactile `paper` cards, `keycap` controls, and `scenery` callouts.
- **Z-Index Layers:**
  - `--z-scene: 10` — world scenery & players
  - `--z-marker: 20` — interactive world markers
  - `--z-hud: 40` — floating HUD panels & the view switcher
  - `--z-popover: 50` — popovers & dropdowns
  - `--z-modal: 60` — dialogs & backdrops
  - `--z-tooltip: 70` — tooltips
- **Motion:** `--duration-fast: 120ms`, `--duration-normal: 200ms`, `--duration-slow: 350ms`, `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`. Prefer explicit transition properties (never `transition-all`). All continuous decorative animations, spatial view transitions, and UI enter/exit/press motions are paused/disabled under `@media (prefers-reduced-motion: reduce)`.
- **Focus & Contrast:** Interactive controls always show a visible `:focus-visible` ring (`2px` `--ring` with `1–2px` offset and `outline-hidden` for Forced Colors compatibility). Text meets `>= 4.5:1` WCAG AA contrast on its surface (`--destructive` is `oklch(0.57 0.215 25.38)` with white `--destructive-foreground` at `4.98:1`; `--tertiary-foreground` is light on `--tertiary`; use `text-muted-foreground`, never `text-muted`, for secondary HUD copy).
- **Scoped Surface Reset & Overlays:** `:root, [data-surface='hud']` explicitly resets every surface-scoped token so nesting `data-surface="hud"` inside `paper`/`notebook`/`scenery` never leaks light-surface values. Overlay primitives (`DialogContent`, `PopoverPopup`, `DropdownMenuContent`, `TooltipPopup`) declare their surface on the popup so its tokens survive portaling. Use the component's `surface` option where available. Filled destructive controls use opaque `--destructive`, `--destructive-hover`, and `--destructive-pressed` backgrounds with `--destructive-foreground`. For destructive menu text, use `--destructive-text`.

---

## Shapes

- **Radius:** Unified `--radius: 6px` (`--radius-base: 6px`, `--radius-sm: 4px`, `--radius-md: 6px`, `--radius-lg: 10px`).

## Components

| Component | Role |
| --- | --- |
| Button | Use primary, outline, ghost, plain, or destructive according to the action. |
| Keycap | Use tactile key labels in scenery and game navigation. |
| Input | Use semantic input and focus colors on the current surface. |
| Card | Keep reading cards on Paper and operational cards on HUD. |
| Dialog and popover | Set the intended surface on the popup so its tokens survive portaling. |

### Layer Boundary

- **`src/components/ui/`** — Pure, stateless, accessible UI primitives only. **Zero** imports from `game-ui/`, **zero** audio/hotkey hooks, **zero** Convex queries, **zero** `useGlobalState`, **zero** `useFloatingContext`, **zero** scene-specific dimensions unless exposed as an explicit variant (`variant="scenery"`).
- **`src/components/game-ui/`** — Game-coupled wrappers (`UserAvatar`, `KeycapButton`, `KeycapTabs`, `ShopWindow`, `ChatsButton`, `ChatPanel`, `RtcPanel`, `FloatingPanel`, `UserCard`) that connect Convex/global state, hotkeys, and audio to `ui/` primitives.
- **`src/routes/_authed/-components/interactive-layer/`** — Scene-coupled world layers (`Dialog.layer`, `Popover.layer`, `Markers.layer`, `Slot.layer`).

---

## Do's and Don'ts

- **Do** use semantic surface tokens and declare the surface on portaled overlays.
- **Do** keep a visible keyboard focus indicator and respect reduced motion.
- **Don’t** add new palettes, fonts, or ad-hoc radii or shadows during the locked sprint.
- **Don’t** import gameplay dependencies into shared UI primitives.

### Verification

- **Phones:** At `max-width: 640px` or `max-height: 560px`, chrome, sign-in cards and scene dialogs use smaller type (`13–16px`) and tighter padding. Text fields stay at `16px`, because iOS zooms in on anything smaller, and small buttons keep a larger invisible tap area.
- **Automated checks:** Run `pnpm verify:ds` (`scripts/verify-design-system.mjs`) to enforce WCAG AA contrast ratios across HUD/Paper/Scenery, `[data-surface='hud']` token reset completeness, overlay `data-surface` contracts, font role tokens, `ui/` layer boundary purity, and reduced-motion/transition hygiene.
- **Dev component gallery:** Visit `/design-system` in `pnpm dev` (`src/routes/design-system.tsx`, gated behind `import.meta.env.DEV`) to visually inspect HUD, Paper, Notebook, Scenery, nested surface resets, typography, interactive states, and overlays.
