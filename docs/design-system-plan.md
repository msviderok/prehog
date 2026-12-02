# Design System Refinement — Plan

Goal: resolve the token, surface, component-contract, and accessibility drift across Prehog by establishing three explicit visual surfaces (`hud`, `paper`, `scenery`), a single `DESIGN.md` spec, clean CSS token layers, and decoupled `src/components/ui/` primitives.

**Root cause:** Prehog has three distinct visual surfaces (dark HUD panels, warm paper/notebook modals, and translucent cornflower scenery popovers) fighting over one flat `:root` token set, while stock tiny `shadcn base-mira` primitives (`text-xs`, `h-5`) collide with custom game-scaled tactile components (`h-16 text-4xl`).

---

## Surface Model

| Surface (`data-surface`) | Used for | Visual contract |
|---|---|---|
| `hud` (default) | ActionBar, Chat, RTC, DropdownMenu, Inputs | Dark charcoal surfaces, `1px` crisp borders, `Space Grotesk` body (`13–14px`), compact controls |
| `paper` | StageDialog, reading cards, prose | Warm `--notebook-bg` / `--ph-beige`, ink-black text, `2px` dark borders, hard-offset shadows (`--shadow-sm`/`md`) |
| `scenery` | World Popovers, Markers, Keycap prompts, Tooltips | Translucent dark cornflower glass (`--ph-very-dark-cornflower-blue`), light cornflower ink/border, mustard-yellow interactive highlights, `Grandstander` display + 3D tactile keycaps |

**Layer boundary:** `src/components/ui/` owns pure, stateless, accessible primitives only. `src/components/game-ui/` and `src/routes/_authed/-components/interactive-layer/` own Convex queries, floating-panel layout, and scene coupling.

---

## Current Audit Summary

### Tokens & CSS bugs
- `src/styles/index.css:89,106` maps `--ph-pure-black` and `--ph-pure-white` without `:root` definitions; `:26` defines unmapped duplicate `--tertiary-light`.
- `Space Grotesk` is loaded in `src/styles/index.css:2` but never assigned; `src/styles/typeset.css:9-10` reads undefined `--font-heading`, `--font-mono`, and `--radius` (while `index.css` defines `--font-weight-heading` and `--radius-base`).
- `src/styles/color-utils.css:53-54` has a stray space inside `--value(--color- *, [*])` in `border-glow-*`.
- `src/routes/__root.tsx:43` has typo `overfow-hidden`.
- `components.json:8` points to non-existent `src/app.css`.
- Dead `dark:` branches remain in `input.tsx`, `textarea.tsx`, `badge.tsx`, `dropdown-menu.tsx`, and `-PosthogJobApplication.tsx` (`class="dark"` is permanently set with no light theme).
- Hardcoded colors bypass tokens in `button.tsx`, `ChatMessages.tsx`, `UserCard.tsx`, `avatar.tsx`, and `separator.tsx` (`bg-black`, invisible on dark HUD cards).

### Broken component contracts
- `button.tsx:37-46` only defines `variant="outline"` and `size="default" | "sm"`, while callers pass `variant="default"`, `variant="plain"`, `size="md"`, and `size="icon-xs"`.
- `ActionBar.tsx:55` passes `<Tabs variant="line">`, which does not exist in `tabs.tsx:24-60`.
- `card.tsx:10-54` mixes dark `bg-card text-card-foreground` in `base` with light beige `vibe: 'clear-sheet'` and `content: 'text-black'`.
- `popover.tsx:29-74` uses undefined `--bc` and invalid `*:nth-[0]`; `Popover.layer.tsx:58-86` duplicates popup/arrow styling inline.
- Mixed radii (`rounded-base`, `rounded-lg`, `rounded-md`) and `separator.tsx:4` imports `tailwind-variants` instead of `tailwind-variants/lite`.

### Accessibility & coupling
- Low contrast: `--tertiary-foreground` (`L=0.207`) on `--tertiary` (`L=0.478`), plus `text-muted` (`L=0.505`) directly on dark `--card` (`L=0.247`) instead of `text-muted-foreground`.
- Missing/weak focus rings in `tabs.tsx:18` (`focus-visible:outline-hidden`) and `button.tsx:15` (`focus-visible:ring-transparent focus-visible:ring-offset-accent/30`).
- No `@media (prefers-reduced-motion: reduce)` guards on continuous animations (`animate-pulseY`, `animate-blink-neon-sign`, `animate-spinY`, `animate-shakeX`).
- Domain coupling inside `src/components/ui/`: `avatar.tsx` queries Convex (`api.users.isOnline`), `card.tsx` imports `useFloatingContext` and hardcodes panel classes, and `dialog.tsx` couples to `useGlobalState`, hardcodes `1800×800`, and globally blocks Escape/outside-click.

---

## Step-by-Step Execution Plan (~3 hours total)

### Stage 1 — Config & quick bug fixes (~10 min)
- [x] **`components.json:8`** — Change `"css"` from `"src/app.css"` to `"src/styles/index.css"`.
- [x] **`src/routes/__root.tsx:43`** — Fix typo `overfow-hidden` → `overflow-hidden` on `<html>`.
- [x] **`src/styles/color-utils.css:53-54`** — Fix `border-glow-*` syntax: `--value(--color- *, [*])` → `--value(--color-*, [*])`.
- [x] **`src/components/ui/separator.tsx:4-7`** — Switch import to `tailwind-variants/lite` and change `bg-black` → `bg-border`.

### Stage 2 — Spec & token foundation (~45 min)
- [x] **Create `DESIGN.md`** — Document the 3 surfaces (`hud`, `paper`, `scenery`), font roles (`Space Grotesk` for HUD/body, `Grandstander` for display/scenery/keycaps, plus mono), radius/border/shadow/z-index/motion scales, and the `ui/` vs `game-ui/` layer boundary.
- [x] **`src/styles/index.css:18-63`** — Reorganize `:root` into raw primitives + default `hud` semantics:
  - Define missing `--ph-pure-black` and `--ph-pure-white` (referenced at lines 89 and 106).
  - Delete duplicate unmapped `--tertiary-light` (line 26).
  - Lighten `--tertiary-foreground` so contrast on `--tertiary` is `>= 4.5:1`.
  - Add `--status-online`, `--status-warning`, `--status-info`, `--chat-mine`, `--chat-their`, `--surface-hover`, `--surface-pressed`, `--focus-ring`, z-index scale tokens, and motion duration tokens.
- [x] **`src/styles/index.css:64-120`** — Add surface overrides and complete `@theme inline`:
  - Add `[data-surface="paper"]` (maps `--notebook-bg`/`--ph-beige`, ink-black foreground, `2px` dark border).
  - Add `[data-surface="scenery"]` (maps `--ph-very-dark-cornflower-blue` glass, light cornflower ink/border, mustard highlight).
  - In `@theme inline`, map `--font-sans` (`Space Grotesk`), `--font-display`/`--font-heading` (`Grandstander`), `--font-mono`, unified `--radius` + `--radius-sm|md|lg`, and all new semantic tokens.
- [x] **`src/styles/typeset.css:9-10`** — Wire `.typeset` and `.typeset-notes` to the defined `--font-heading`, `--font-mono`, `--radius`, and semantic foreground/border tokens so prose adapts cleanly to `paper` and `hud`.
- [x] **`src/styles/animations.css` & `src/styles/view-transitions.css`** — Add `@media (prefers-reduced-motion: reduce)` guards pausing/disabling `animate-pulseY`, `animate-blink-neon-sign`, `animate-spinY`, `animate-shakeX`, and collapsing view transitions.

### Stage 3 — Core `src/components/ui/` primitives (~60 min)
- [x] **`src/components/ui/button.tsx:15-46`** — Rebuild button contracts and decouple keycaps:
  - Replace hardcoded `bg-white`, `shadow-gray-400`, `bg-gray-100` with semantic tokens.
  - Add variants: `default` (solid), `outline`, `ghost`, `plain`, `destructive`, `keycap`.
  - Add sizes: `xs`, `sm`, `md`, `lg`, `icon-xs`, `icon-sm`, `icon`, `keycap`, `keycap-sm`.
  - Replace `focus-visible:ring-transparent focus-visible:ring-offset-accent/30` with `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`.
  - Move `KeycapButton` / `KeycapLeft|Right|Up|Down` into `src/components/game-ui/KeycapButton.tsx` (using `variant="keycap"`), keeping a temporary re-export if needed.
- [x] **`src/components/ui/tabs.tsx:18-60`** — Add `variant="line" | "keycap"` (compact HUD underline tabs vs scenery keycap tabs) and replace `focus-visible:outline-hidden` with `focus-visible:ring-2 focus-visible:ring-ring`.
- [x] **`src/components/ui/card.tsx:5-54`** — Remove `useFloatingContext` and hardcoded `rtc-panel`/`chat-panel`/`scenery` classes; replace the conflicting `vibe: 'clear-sheet'` + `content: 'text-black'` override with a `surface="hud" | "paper" | "notebook" | "scenery"` prop setting `data-surface`.
- [x] **`src/components/ui/dialog.tsx:2`** — Remove `useGlobalState` coupling; split into `variant="default"` (standard responsive modal with Escape/outside-click enabled) and `variant="scenery"` (retains `1800×800` sizing and opt-in Escape/outside-click blocking).
- [x] **`src/components/ui/popover.tsx:29-74`** — Fix undefined `--bc` and invalid `*:nth-[0]`; add `variant="default"` (HUD) + `variant="scenery"` (cornflower glass).
- [x] **`src/components/ui/avatar.tsx:1-111`** — Extract Convex `useQuery(api.users.isOnline)` into a new `src/components/game-ui/UserAvatar.tsx` wrapper (pass `isOnline?: boolean` to pure `Avatar`) and replace `bg-blue-400` (line 111) with `bg-status-online`.

### Stage 4 — Harmonize stock `base-mira` primitives (~25 min)
- [x] **`src/components/ui/input.tsx` & `src/components/ui/textarea.tsx`** — Delete dead `dark:` classes, bump cramped `text-xs h-5` sizing to the readable HUD scale (`13–14px`), and align border radius to `DESIGN.md`.
- [x] **`src/components/ui/badge.tsx` & `src/components/ui/alert.tsx`** — Delete dead `dark:` classes, wire semantic status tokens, and unify radius/border width.
- [x] **`src/components/ui/dropdown-menu.tsx:20` & `src/components/ui/toggle.tsx:8`** — Delete dead `dark:` classes, align radius, and verify both use valid `Button` variants from Stage 3.
- [x] **`src/components/ui/tooltip.tsx` & `src/components/ui/button-group.tsx`** — Replace mixed `rounded-lg`/`rounded-md` with the unified radius scale and z-index tokens.

### Stage 5 — Migrate consumers & verify (~40 min)
- [x] **`src/components/game-ui/ActionBar.tsx:55-67`** — Keep `<Tabs variant="line">` and `<Button variant="plain" size="md">` (now backed by real variants), and replace `text-muted` with `text-muted-foreground`.
- [x] **`src/components/game-ui/ChatPanel.tsx:55` & `src/components/game-ui/ChatMessages.tsx:65-92`** — Apply chat-panel layout classes (moved out of `card.tsx`) on `ChatPanel`'s wrapper; replace `bg-sky-800` / `bg-slate-700` with `bg-chat-mine` / `bg-chat-their`, and `text-muted` with `text-muted-foreground`.
- [x] **`src/components/game-ui/UserCard.tsx:80-102` & `src/components/game-ui/rtc-panel/RtcPanel.tsx:165`** — Replace `text-blue-400` with the semantic status/accent token, replace `text-muted` with `text-muted-foreground`, swap `Avatar` → `UserAvatar`, and move RTC panel layout classes from `card.tsx` onto `RtcPanel`.
- [x] **`src/routes/_authed/-components/interactive-layer/Popover.layer.tsx:58-86`** — Replace inline duplicated popover/arrow markup with `<Popover variant="scenery">` (`data-surface="scenery"`).
- [x] **`src/routes/_authed/tour/-StageDialog.tsx`** — Set `data-surface="paper"` and `variant="scenery"`.
- [x] **`src/routes/_authed/application/-PosthogJobApplication.tsx:17-49`** — Strip dead `dark:` classes and pasted Radix/`prose` markup; use `.typeset` (`Prose`) + `Collapsible` instead.
- [ ] **Verify** — `vp lint`, `tsc --noEmit` (`src/`), and `vp build` passed; manual Tab-through of HUD panel, paper dialog, and scenery popover still to spot-check in browser.
