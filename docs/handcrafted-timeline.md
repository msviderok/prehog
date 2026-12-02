# Prehog — Handcrafted Timeline (`handcrafted-checkpoint`)

> **Verifiable boundary:** Git tag `handcrafted-checkpoint` (`8b0c788`, Dec 2, 2026)  
> **Span:** April 30 – December 2, 2026 (7 months)  
> **By the numbers:** 94 commits · 13,763 lines of hand-written TS/TSX/CSS (excluding generated files) · 114 PNG assets · 28 audio files

This document records everything built **100% by hand** before bringing in AI tooling to help cut scope, lock the UI, and ship the final 2-week sprint. Each milestone below is structured to map directly onto an interactive timeline stop in the game or portfolio.

---

## Stop 1 — April 30 – May 4, 2026: Choosing the Hard Mode Stack
**Commits:** `f8cc07b` → `795fc3a`  
**Headline:** *Built the foundation on SolidJS + TanStack Start + Convex — and ported the missing ecosystem pieces myself.*

Instead of grabbing a standard React template, Prehog started on SolidJS + TanStack Start + Convex + Clerk. Because several libraries didn't have SolidJS adapters yet, a huge chunk of the "hidden work" behind this game is open-source plumbing built alongside it:
- **`convex-solidjs`** — custom SolidJS client adapter for Convex queries and mutations.
- **`@msviderok/base-ui-solid`** & **`@msviderok/shadcn-to-solid`** — SolidJS port of Base UI and a CLI to bring shadcn components over to Solid.
- Full Clerk ↔ Convex authentication wiring, including Svix webhooks syncing Clerk users into Convex (`convex/clerk.ts`, `convex/users.ts`, `convex/auth.convex.ts`).

---

## Stop 2 — May 6 – May 10, 2026: A Zero-Canvas 2D Game Engine in Pure CSS + Solid
**Commits:** `772bccf` → `4b3c9e5`  
**Headline:** *Delta-time movement, viewport scaling, sprite animations, and collision detection — without `<canvas>` or a game engine.*

- Built a custom `requestAnimationFrame` loop (`src/lib/createRAFLoop.ts`) with delta-time (`dt`) movement scaling so physics feel identical across refresh rates.
- Designed a viewport-aware world coordinate system (`src/routes/_authed/-components/GameState.ts`) converting world units into responsive scaled pixels with camera travel bounds.
- Implemented sprite-sheet character animation driven purely by CSS `background-position-x` and `steps()`, plus player-to-scenery collision detection and interactive world popovers.

---

## Stop 3 — May 27 – July 3, 2026: Real-Time Chat, Draggable HUD & Peer-to-Peer WebRTC Calls
**Commits:** `ce239e7` → `7788cc9`  
**Headline:** *Turned a solo portfolio into a live social space with floating panels, live chat, and working video/audio calls.*

- **Floating desktop-style HUD:** Integrated `@dnd-kit/solid` for draggable floating panels (`FloatingPanel.tsx`, `ActionBar.tsx`), solving SSR and double-mount bugs along the way.
- **Live chat & presence:** Built Convex-backed chat rooms (`convex/chats.ts`, `convex/chatMembers.ts`) with separate real-time tables for online status and typing indicators (`db982ea`).
- **From-scratch WebRTC (`src/lib/createRtcState.ts` — 460 lines):** Implemented full peer-to-peer audio/video calling with Convex signaling, ICE candidate queueing, live call timers, mic/camera/speaker device switching (`createMediaDevices.ts`), and cross-browser workarounds (including Firefox's empty media-device enumeration quirk).
- Cleaned up dead code and unused dependencies with `knip` and prepared production builds on Nitro.

---

## Stop 4 — July 4 – July 24, 2026: True Multiplayer, Audio & PostHog Wiring
**Commits:** `e5afbc4` → `9ee7d63`  
**Headline:** *Multiple players walking, colliding, and sounding alive in the same room.*

- Added `useStableQuery` to prevent UI flicker on reactive Convex updates and wired live multiplayer movement sync (`convex/gameState.ts`, `convex/presence.ts`, `useWatchPresence.ts`).
- Built player-to-player collision detection on top of scenery collisions (`f15e465`).
- Integrated **PostHog** on both client and Convex backend (`posthog-js`, `@posthog/convex`, `convex/posthog.ts`).
- Built an audio manager (`src/audio/AudioManagerProvider.tsx`, Howler) with 28 audio files covering footsteps (carpet, concrete, stone, floor), UI pops, toggles, dial/call tones, fire effects, and music.
- Added loading screen orchestration and the first animated hats riding on top of the player sprite.

---

## Stop 5 — August 16 – September 17, 2026: Custom Build Tooling & World Expansion
**Commits:** `c819461` → `e73cd60`  
**Headline:** *Wrote a custom Vite codegen plugin for type-safe assets and expanded the world into multiple rooms.*

- **Custom Vite Asset Plugin (`assets.plugin.ts`):** Built a Vite plugin that crawls every route's `-assets/` folder, reads real PNG pixel dimensions via `image-size`, formats output with `oxfmt`, and generates `src/routeAssets.gen.ts` — giving every sprite and scenery asset compile-time type safety and exact dimensions automatically.
- **Migrated to Vite+ (`vite-plus`) & type-safe env:** Moved tooling to `vp` + `oxfmt`/`oxlint` and replaced raw `process.env` with validated env schemas (`@t3-oss/env-core`).
- **3D CSS Event Markers & Performance Fixes:** Replaced basic hitboxes with animated 3D CSS markers, added route preloading + single-flight mutations (`useSingleFlightMutation.ts`), added browser back/forward navigation blocking (`901212c`), and eliminated an expensive CSS `drop-shadow` bottleneck (`75a8f91`).
- **New rooms & scenes:** Built out the multi-building `main` hub, the `tour` experience room (5 career stages), and the animated construction-site `/application` route featuring custom hog crew artwork (`hog_truck`, `hog_drill`, `hog_noting`, `hog_donotcross`) plus an interactive PostHog Product Engineer application breakdown (`-PosthogJobApplication.tsx`).

---

## Stop 6 — September 22 – October 15, 2026: Composable Interactive Architecture & Live Wardrobe
**Commits:** `a91ebd7` → `4b3c532`  
**Headline:** *Refactored the entire world into composable primitives and built a CSS-driven skin + hat system.*

- **Composable `InteractiveNode` framework (`src/routes/_authed/-components/interactive-layer/`):** Re-architected all world objects into clean compound components (`Root`, `Asset`, `Marker`, `Popover`, `Dialog`, `Portal`, `Preload`) backed by a typed `NodeRegistry` in `GameState`.
- **Attribute-driven CSS Sprite & Hat Engine (`src/styles/player.css`, `properties.css`):** Unified player rendering with typed CSS `@property` values and `cqw` container-query units. Decoupled hats from the player body while synchronizing hat keyframes (`hat-idle` duck/jump offsets) so hats never lag behind the character.
- **4 Complete Skins + Live Wardrobe:** Added `default`, `dyno`, `robohog`, and `spidey` skins (idle, walk, jump, wave, plus special emotes like phone call, hello sign, magnifying glass, nervous fall, and fire effect), wired into a dual-carousel Wardrobe dialog that temporarily hijacks the live player sprite for real-time preview (`64ab982`).
- Implemented multi-phase jump animation (`player-jump-start` → `player-jump-end`) using partial sprite-sheet frame ranges.

---

## Stop 7 — November 6 – December 2, 2026: Stage Dialogs & The `handcrafted-checkpoint`
**Commits:** `27613d6` → `8b0c788`  
**Headline:** *Reworked tour dialogs and shared UI — then drew a line in the sand to ship.*

- Rebuilt tour stage dialogs (`src/routes/_authed/tour/-StageDialog.tsx`) with nested vertical project tabs, keyboard arrow keycaps, scrollable prose, and Escape handling.
- Migrated UI styling from `class-variance-authority` to `tailwind-variants` slots and expanded the viewport to full height with scale-aware utilities.
- **The Pivot (Dec 2, 2026):** After 7 months and 94 hand-crafted commits, UI token drift and perfectionism stalled the finish line. Tagged this exact state as **`handcrafted-checkpoint`** (`8b0c788`) as a permanent, verifiable receipt of the hand-built codebase before bringing in AI to help fix UI contracts, build a sprite frame-range helper tool, and ship the finished game in 2 weeks.

---

## Suggested Interactive Timeline Format (For the Game / Portfolio)
When we turn this into an interactive UI inside Prehog, each of the **7 stops** works cleanly as a clickable milestone node with:
1. **Date + Tag/Commit Pill** (clickable link straight to GitHub commit/tag)
2. **1-Line Punchy Title** (from the *Headline* above)
3. **2–3 Key Receipts** (e.g., *"460-line WebRTC stack"*, *"Custom Vite asset codegen plugin"*, *"Ported Base UI + Convex to SolidJS"*)
4. **Optional Live Demo Hook** (e.g., Stop 4 plays a footstep/pop sound; Stop 6 toggles a skin preview; Stop 7 shows the `handcrafted-checkpoint` → `main` diff badge)
