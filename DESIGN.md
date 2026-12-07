# Prehog Design System (`DESIGN.md`)

**Status:** Locked for the 2-week ship sprint. Do not introduce new surface palettes, fonts, or ad-hoc radius/shadow values until the playable loop is shipped.

---

## 1. Visual Surfaces (`data-surface`)

Prehog uses **three explicit surfaces**. Every container declares or inherits one surface via `data-surface="..."` instead of overriding colors ad-hoc:

| Surface | `data-surface` | Where used | Ground / Ink / Border |
| --- | --- | --- | --- |
| **HUD** (default) | `hud` (or omitted on `:root`) | ActionBar, Chat, RTC panel, DropdownMenu, Inputs, standard Dialogs | Dark charcoal (`--background` / `--card`), near-white ink (`--foreground`), crisp `1px` dark/subtle borders, `Space Grotesk` (`13–14px`) |
| **Paper / Notebook** | `paper` / `notebook` | `StageDialog`, reading cards, `Prose` (`.typeset`), application notes | Warm paper (`--notebook-bg` / `--ph-light-beige`), ink-black text, `2px` dark borders, hard-offset shadows (`--shadow-sm` / `--shadow-md`) |
| **Scenery** | `scenery` | World Popovers, Markers, Keycap prompts, scene tooltips | Hand-inked storybook placards: warm notebook cream (`--notebook-bg`), mustard-yellow title ribbon (`--ph-mustard-yellow`), `3px` ink-black borders, hard-offset shadows (`--shadow-md`), `Grandstander` titles + `Space Grotesk` copy + 3D tactile keycaps |

---

## 2. Typography

Only **two web fonts** plus system monospace:
- **HUD & Body (`--font-sans`):** `Space Grotesk`, sans-serif — readable UI chrome, chat, forms, prose body (`13–14px` in HUD, `16–20px` in reading dialogs).
- **Display & Scenery (`--font-display` / `--font-heading`):** `Grandstander`, sans-serif — headings, world markers, keycap prompts, playful titles.
- **Monospace (`--font-mono`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` — code snippets, timestamps, debug readouts.

---

## 3. Scales (Radius, Shadows, Z-Index, Motion)

- **Radius:** Unified `--radius: 6px` (`--radius-base: 6px`, `--radius-sm: 4px`, `--radius-md: 6px`, `--radius-lg: 10px`).
- **Hard-offset Shadows:** `--shadow-2xs` (`1px`) through `--shadow-2xl` (`16px`), reserved primarily for tactile `paper` cards, `keycap` controls, and `scenery` callouts.
- **Z-Index Layers:**
  - `--z-scene: 10` — world scenery & players
  - `--z-marker: 20` — interactive world markers
  - `--z-hud: 40` — floating HUD panels & ActionBar
  - `--z-popover: 50` — popovers & dropdowns
  - `--z-modal: 60` — dialogs & backdrops
  - `--z-tooltip: 70` — tooltips
- **Motion:** `--duration-fast: 120ms`, `--duration-normal: 200ms`, `--duration-slow: 350ms`. All continuous decorative animations and spatial view transitions are paused/disabled under `@media (prefers-reduced-motion: reduce)`.
- **Focus & Contrast:** Interactive controls always show a visible `:focus-visible` ring (`2px` `--ring` with `2px` offset). Text meets `>= 4.5:1` contrast on its surface (`--tertiary-foreground` is light on `--tertiary`; use `text-muted-foreground`, never `text-muted`, for secondary HUD copy).

---

## 4. Layer Boundary

- **`src/components/ui/`** — Pure, stateless, accessible UI primitives only. **Zero** Convex queries, **zero** `useGlobalState`, **zero** `useFloatingContext`, **zero** scene-specific dimensions unless exposed as an explicit variant (`variant="scenery"`).
- **`src/components/game-ui/`** — Game-coupled wrappers (`UserAvatar`, `KeycapButton`, `ActionBar`, `ChatPanel`, `RtcPanel`, `FloatingPanel`, `UserCard`) that connect Convex/global state to `ui/` primitives.
- **`src/routes/_authed/-components/interactive-layer/`** — Scene-coupled world layers (`Dialog.layer`, `Popover.layer`, `Markers.layer`, `Slot.layer`).
