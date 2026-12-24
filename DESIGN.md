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
| **HUD** (default) | `hud` (or omitted on `:root`) | Debug tools, DropdownMenu, Inputs, standard Dialogs | Dark charcoal (`--background` / `--card`), near-white ink (`--foreground`), crisp `1px` dark/subtle borders, `Space Grotesk` (`13–14px`) |
| **Paper / Notebook** | `paper` / `notebook` | `StageDialog`, reading cards, `Prose` (`.typeset`), application notes. Open chats and calls (`ChatPanel`, `RtcPanel`) use its text colors, but have their own look, see [Chats and calls](#chats-and-calls) | Warm paper (`--notebook-bg` / `--ph-light-beige`), ink-black text, `2px` dark borders, hard-offset shadows (`--shadow-sm` / `--shadow-md`) |
| **Scenery** | `scenery` | World Popovers, Markers, Keycap prompts, scene tooltips, and the game's own controls (`PingButton` and the signs; shared styles in `game-ui/chrome.css`) | Hand-inked storybook placards: warm notebook cream (`--notebook-bg`), mustard-yellow title ribbon (`--ph-mustard-yellow`), `3px` ink-black borders, hard-offset shadows (`--shadow-md`), `Grandstander` titles + `Space Grotesk` copy + 3D tactile keycaps |

---

## Typography

Only **two web fonts** plus system monospace:
- **HUD & Body (`--font-sans`):** `Space Grotesk`, sans-serif — readable UI chrome, chat, forms, prose body (`13–14px` in HUD, `16–20px` in reading dialogs).
- **Display & Scenery (`--font-display` / `--font-heading`):** `Grandstander`, sans-serif — headings, world markers, keycap prompts, playful titles.
- **Monospace (`--font-mono`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` — code snippets, timestamps, debug readouts.

---

## Layout

StageDialog spreads the narrative and project dossier across two columns when the notebook container has room. At narrower widths they stack in reading order. Keep longer content in the scrollable reading region.

The only thing in a corner of the street is the phone that peeks out of the bottom right, see [The phone](#the-phone). It is the only home of the game's controls. The hogs with tips are pieces of the scene layout (`helperPieces.ts`), and only their speech is an overlay.

The shape of the viewport decides how the street fits the screen (`framing.ts`), not the device, and there is nothing to switch. Taller than wide is always **Split screen**: the street in a framed window with the controls (the deck) below it. Anything else is **Full screen**: the street is exactly as tall as the screen, on large screens too, so nothing is ever drawn around the picture.

The street always gets 52% of a tall screen, and the deck the rest. Nothing that opens on the deck changes the size of the street, on any device. Only very small screens give the street less, because the deck needs at least 236px.

The deck is a **handheld console** (`DeckControls`), made of the same sage plastic as the chats and calls. From top to bottom:

1. **Display:** the little street (`StreetMap`) with roofs, windows and a pavement, in a dark bezel with a red lamp. The bracket is the part on screen, the coral dot is the player. Both move with `transform` only.
2. **Phone:** one mustard button that takes out the phone. It carries the count of new messages.
3. **Pad:** phones (touch, under 600px wide) have the place for the thumb stick, and Jump. Everything else has a cross (`DPad`) and two round buttons on a slant.
   - **Cross:** hold to walk, slide to turn, two arms at once to walk diagonally. Shift or two taps run. It stops when the finger lifts or slips off, and when the window loses the focus. Only the stick or the cross can steer at one time (`lib/steering.ts`).
   - **A** jumps when it goes down, not when it comes up. **B** is the `E` key and turns mustard next to somebody or something. No button on the pad takes the focus from the keyboard.

A dialog of the street takes the whole screen, so the console steps aside. Touch targets are at least 44px and fit a width of 320px. What does not fit is left out in this order: the speaker, the name, the words below A and B. Nothing on the console moves by itself. On screens up to 700px tall, conversations on the street get smaller type so that the player stays visible.

### The phone

All controls live on a phone (`game-ui/phone/`): Chats, Browser, Ping me, Account or Sign in, Map, Sound, and Engine for admins on a desktop.

- **Place:** on wide screens it lies over the street on the right, and the camera moves over to make room (`phoneCover` in `framing.ts`). The street gets no smaller, only 22% darker, and its prompts and lights are gone. What is behind the phone at the end of a scene is `EDGES` in `street.ts`. On split screens the phone is the whole screen.
- **Keys:** Tab opens it when nothing has the focus, `P` opens and closes, `M` opens the Map. Esc goes back and then closes. While it is out, WASD and the arrows move around the phone, `E` opens, and the player stands still. No shortcut works while somebody types.
- **Looks:** iHog is the default, with Hog Phone, Post Phone and Hawk Phone (`looks.tsx`). Each player has one stored, like the hat. The frames and logos are placeholders until the artwork is there.
- **In the paw:** a small phone shows at the player's paw while theirs is out. Others see it too.
- **Chats and calls:** a chat or a call can move to a classic window, on wide screens only. Windows can be dragged and stacked, never leave the screen, and step aside for the open phone. A call can go full screen. Without the phone it shrinks to a strip.
- **New message:** a card for 5 seconds, next to the corner phone or at the top of the open one.
- **Codes:** the signs of stages 1 to 4 on the tour have a code. `E` scans it, and the site opens in the Browser app. On wide screens one button makes it the full-screen browser.
- **Sound:** off until somebody turns it on. It is remembered.

### Limelight and conversations

At an encounter the street goes dark and the light stays on whatever the encounter is about (`Limelight.tsx`, `limelight.css`). There is no other backdrop on the street.

- **Light:** a piece says what it does with `light` in its behaviour. `outline` (the default) stays bright with a glowing edge, `bright` is for signs that light up by themselves, `parts` darkens the picture but not what is on it, `none` goes dark. Other hogs and markers go dark too, the players never do.
- **Edge:** one soft warm rim, equally thick on every picture. It follows a traced silhouette. Run `node scripts/trace-outlines.mjs` when one of those pictures changes. A shopkeeper who is painted into a shop has a silhouette in `-cast.ts`.
- **Talk:** a comic bubble with only the words and the choices. The name is a mustard label over the speaker's head, and the bubble stands on it. Without room above it goes to a side. Helpers have no name and talk next to themselves.

### Construction site

`/application` uses the street's markers, light, bubbles and names, nothing of its own. Its layout, crew and story live in `application/-site/`.

- **Markers:** the street's own, with the beam and the sparks at 80%. The stars around the player keep their size.
- **Pieces:** every hog and thing is a window onto one of the existing pictures, with its own outline and its own place on the floor (`cuts.ts`). No picture is copied or changed.
- **Ways:** the hog with the sign switches between five ways to go through the site. Each starts from scratch.
- **Scenes:** when the story takes over, the player can't walk and the markers are gone. With reduced motion, things are just there instead of flying in.

## Elevation & Depth

- **Hard-offset Shadows:** `--shadow-2xs` (`1px`) through `--shadow-2xl` (`16px`), reserved primarily for tactile `paper` cards, `keycap` controls, and `scenery` callouts.
- **Z-Index Layers:**
  - `--z-scene: 10` — world scenery & players
  - `--z-marker: 20` — interactive world markers
  - `--z-hud: 40` — floating HUD panels & the street map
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

### Chats and calls

One look everywhere, on the phone, in the classic windows and on the console below the street alike: a chunky **handheld**. It is the choice out of three (`paper`, `handheld`, `bulletin`), and there is no switcher anymore.

- **Shell:** sage plastic (`--shell`) with a `3px` ink border, round corners (`26px`), light from above and a thick edge below (`--rim`). Windows have an aerial, title bars an earpiece.
- **Screen:** messages, the list, text fields and the picture of a call are set into the shell. Pale blue (`--glass`) with ink text. Your own messages are white on `--ph-dark-cornflower-blue`.
- **Buttons:** round rubber (`--key`) that goes in when pressed. `--rubber` for the main action, `--primary` to hang up.
- **Lamp:** mustard when somebody is online. The word next to it says the same.
- The tokens and the buttons are in `game-ui/chrome.css`, the windows are in `game-ui/windows.css`, the phone in `game-ui/phone/phone.css`. The console adds `game-ui/deck-controls.css`. These radii and colors belong to the phone, chats, calls and the console only.
- Text has at least `4.5:1` in every state. The lowest is `4.55:1`.

### Layer Boundary

- **`src/components/ui/`** — Pure, stateless, accessible UI primitives only. **Zero** imports from `game-ui/`, **zero** audio/hotkey hooks, **zero** Convex queries, **zero** `useGlobalState`, **zero** `useFloatingContext`, **zero** scene-specific dimensions unless exposed as an explicit variant (`variant="scenery"`).
- **`src/components/game-ui/`** — Game-coupled wrappers (`UserAvatar`, `KeycapButton`, `KeycapTabs`, `HogPhone`, `ChatPanel`, `RtcPanel`, `FloatingPanel`) that connect Convex/global state, hotkeys, and audio to `ui/` primitives.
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
