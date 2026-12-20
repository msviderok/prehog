# SPEC: Encounter UI v2 (dialogue box, Clippy helpers, marquee signs)

**Status:** approved by the user via mockups. The **mockups are the source of truth**: port their CSS, SVG generation and timings **verbatim**. Don't redesign, "improve", rename visual tokens or re-time anything.

| Source of truth | What it defines |
|---|---|
| `.scratch/marker-interaction/gallery.template.html` | Sign kit, every building sign, dialogue box, 3 helpers, minimal hint, copy deck (`CARDS`), wardrobe flip, tips-off |
| `.scratch/marker-interaction/signs-codex.js` (`cx1` branch only) | The Experience sign ("Stage door") |
| `.scratch/marker-interaction/mockup.template.html` | Dialogue-box variant **A** behaviour: typewriter, entry/exit sequence, term underline + margin note, touch and reduced-motion handling |

Build the mockups to look at them: `python3 -I build-gallery.py` → `gallery.html`, and `python3 -I build-mockup.py` → `mockup.html`. Open them with `?lit=all&motion=reduced` for the final states.

---

## 0. Hard rules

1. **Scene art stays identical to HEAD.** Never move, rescale, re-parent or restyle existing assets. Never touch layout data (`convex/**`, layout JSON, `scene-geometry/*.gen.json`), and never edit existing PNGs. Signs are **new overlays** rendered via behaviour `parts` or marker children. Take before/after screenshots of `/main` with nobody on a marker: they must match pixel-for-pixel, except for the new idle signs.
2. **Work in `/Users/msv/codeforfun/prehog` directly** (the dev server on :3000 picks it up). The tree has **uncommitted user changes** (`Scene.tsx`, `Player.tsx`, `tour/-scenery.tsx`, `assets.plugin.ts` …). Preserve them. Never `git stash`, `checkout`, `reset` or `clean`. Don't commit.
3. **Out of scope, don't touch:**
   - The application-scene walkthrough stops (`application/-scenery.tsx` `Stop`, `Pip`).
   - The tour-scene stage popovers (`tour/-scenery.tsx` encounters other than `door`).
   - `Popover.layer.tsx`: it keeps serving the tour stages.
   - The marker spotlight visuals in `InteractiveNode.marker.tsx` (`EventMarker`).
4. **DESIGN.md exception, approved by the user:**
   - The sign art, XP balloon (`--xp-yellow`) and teacher title-bar gradient are **illustration colours**. Declare them as scoped custom properties inside the new CSS file only, never in global tokens.
   - The mockup radii and shadows are allowed **only** inside the new encounter CSS.
   - Fonts: Grandstander + Space Grotesk only. No `transition-all`. Reduced motion must be honoured.
5. **No blur glows anywhere in new code.** No `filter: blur`, no `drop-shadow(` glow and no soft-glow `box-shadow`. The only filter allowed is `saturate()/brightness()` on `.sk-panel` (idle dimming), exactly as in the gallery.

## 1. Architecture (new files)

```
src/routes/_authed/-components/encounter-ui/
  EncounterUi.layer.tsx     // screen-space layer: renders the active node's Talk | Helper | Hint; owns the entry/exit sequence + typewriter
  Talk.tsx                  // dialogue box (mockup variant A)
  Helper.tsx                // Clippy helper: 'placard' | 'teacher' | 'painter' + XP balloon
  Hint.tsx                  // minimal keycap pill (doors + tips-off fallback)
  Choice.tsx                // keycap choice row; wraps KeycapButton.Keycap (hotkey + click + touch)
  Term.tsx                  // wavy-underlined term + ink margin-note (replaces InfoTooltip usage inside Talk)
  MarqueeSign.tsx           // <MarqueeSign kind=… active=…/> — SVG built by signKit.ts
  signKit.ts                // verbatim port of gallery `kit()`, `svgWrap`, `SIGN.*`, plus `cx1` from signs-codex.js
  encounterPrefs.ts         // session prefs: tipsOff, closet, seen(nodeId) — sessionStorage, every access in try/catch, in-memory fallback
  encounter-ui.css          // all CSS ported from the mockups (scoped under [data-encounter-ui] / [data-marquee])
  encounterPrefs.test.ts    // vitest: prefs survive storage throwing; seen() per node; toggles
  signKit.test.ts           // vitest: every SIGN kind returns an <svg viewBox="0 0 480 176"> with ≥1 .sk-beam and one .sk-glyph per letter
```

Export the authoring API from `interactive-layer/index.ts`:

```tsx
<InteractiveNode.Talk portrait={{ routeId, asset, crop: { x, y, size } }} name="Shopkeeper" sub="Experience" choices={[…]}>
  Here you can take a <InteractiveNode.Term label="walkthrour">It's <i>walkthrough</i> + <i>tour</i>, get it? You get it, right?..</InteractiveNode.Term> of my professional experience.
</InteractiveNode.Talk>

<InteractiveNode.Helper kind="placard" head="…" line={…} placard={['FREE','OUTFITS →']} chalk={[…]} pict="hanger" choices={[…]} />

<InteractiveNode.Hint choice={{ key: 'E', label: 'Go back', goTo: 'main' }} />
```

`Choice = { key: Hotkey; label: JSX.Element; goTo?: CurrentScene; dramatic?: boolean; onInteract?: (node) => void; hidden?: boolean }`
- The action semantics are **copied from `Marker.Pill`'s `onPress`**: `preferNearest`, `goTo` → `useSceneChange()`, otherwise `onInteract`.
- `hidden: true` registers the hotkey but renders no row. This is for the wardrobe's `Shift+E` dramatic entry.
- Disabled exactly like Pill: `interaction.isActive() || player.isLocked() || !node.collided()`.

Each component registers a slot (`talk` / `helper` / `hint`) on the node via `nodes.registerSlot`, the same way `InteractiveNode.Popover` does. `EncounterUiLayer` is mounted in `Scene.tsx` next to `<PopoverLayer />`. It reads `popover.activeNodeId()` and renders the active node's slot. It's portalled, fixed, `z-(--z-popover)` and `data-surface="scenery"`, and positioned against the scene's `[data-viewport]` rect:
- **Talk:** bottom-centred, `width: min(950px, 100% - 32px)`, overlapping the viewport's bottom edge by 24px.
- **Helper:** bottom-right, 18px from the right edge.
- **Hint:** bottom-right, 28px in.
- **≤ 640px wide:** Talk goes full-width minus 16px gutters, the portrait drops to 96px, and the Helper scales to 0.7 with transform-origin bottom-right.

## 2. Entry sequence (exact; from the mockups)

The trigger is `node.collided()` becoming `true`; `false` reverses everything in ~150ms. Times are from collision.

| t | What |
|---|---|
| 0 | Sign tilt-up `rotateX(24deg→0)` 380ms `--spring`. Existing backdrop dim continues as is |
| 115→815ms | Bulb chase (`--when` per socket, from signKit) |
| 285ms + 51ms·i | Letter lift per glyph |
| 880ms | Ta-da: two flashes (`sk-flash` 380ms) + panel squash `sk-pop` 290ms @895ms |
| then | Hold. Sparkles wink every 6.4s. Nothing else loops |
| 150ms | Talk slides in (`translate 40px→0` 340ms `--ease-out`, opacity 200ms). Portrait pops 420ms spring |
| 350ms | Typewriter at **40 chars/s**, only on the **first visit per session per node** (`encounterPrefs.seen`). Repeat visits show the full text. Space, Enter, E or a click completes it instantly; **E while typing only completes the text**, it doesn't fire the choice |
| after text +120ms | Choices land: opacity + `translate 8px→0`, 70ms stagger |
| 1050ms | Helper hog slides up from below the viewport (520ms spring), wobbles at 1570ms |
| 1350ms | Balloon pops (380ms spring, origin at the tail) |
| 1500ms | Placard text / chalk lines (700ms reveal each, +650ms per line) / painter strokes (520ms each, +380ms·s) |

**Reduced motion** (`prefers-reduced-motion: reduce`): every element goes straight to its final state. No typing, slides, chase, wobble or flicker. The final lit state must be expressed by plain `.lit …` rules, not keyframes (same as the gallery `.rm` handling).

**Remove the building outline glow:** set `highlight: false` on every behaviour that gets a sign (§3). The lit sign plus the existing `PopoverBackdrop` dim replace it.

## 3. Signs (overlays only)

`MarqueeSign` renders the gallery SVG inside an absolutely positioned box with `aspect-ratio: 480/176` and `perspective: 700px`. It's `lit` when the `active` prop is true (behaviour `parts` already receive `active`). It's idle (dimmed, letters dull, bulbs off) otherwise.

| Encounter | Host element (`behaviours` key, `main/-scenery.tsx`) | Kind | Initial box (% of host asset box) |
|---|---|---|---|
| experience | `sign` (existing; keep its tilt `class`, **drop its `parts` text**, hide its bitmap with `[&>img]:opacity-0`) | `cx1` | `inset: 0` (fills the sign node) |
| application | `application` | `application` | left 15%, top −14%, width 70% |
| personal | `personal` | `cafe` | left 18%, top −16%, width 64% |
| wardrobe | `building_3` | `wardrobe` tone purple `oklch(.6 .12 300)` / `oklch(.42 .1 300)` | left 10%, top 4%, width 80% |
| wardrobe2 | `building_5` | `wardrobe` tone blue `oklch(.66 .1 240)` / `oklch(.45 .09 245)` | left 10%, top 4%, width 80% |
| drawboard | `building_1` | `drawboard` | left 22%, top 2%, width 70% (keep `DrawboardWallOverlay`: render both parts) |
| last-door | no building. Render as a child of its `Marker.Root`, centred above the marker, width 220px, bottom at `playerHeight·1.6` world units | `exit` | — |

The initial boxes are **placeholders**. Put them in one exported `SIGN_BOXES` constant in `main/-scenery.tsx` so the user can tune them. They mustn't cover doors.

**Wardrobe flip:** the two-sided `flipper` (front: "Wardrobe" + teacup, back: "Closet" + eagle), exactly as in the gallery. It's driven by `encounterPrefs.closet`, which is **shared by both wardrobes and persists for the session**. The flip transition is 620ms `--spring`.

## 4. Content (copy deck; verbatim from gallery `CARDS`)

Replace each main-scene encounter's `Marker.Pill` + `InteractiveNode.Popover` with:

| Encounter | Component | Portrait / helper | Name · sub | Line | Choices |
|---|---|---|---|---|---|
| experience | Talk | main.png crop 722,318,190 | Shopkeeper · Experience | as gallery (with Term) | `E` Step inside → `goTo: 'tour'` |
| application | Talk | application.png crop 510,280,200 | Clerk · My Job Application for PostHog | as gallery | `E` Read it → `goTo: 'application'` |
| personal | Talk | personal.png crop 380,260,200 | Barista · Personal Stuff | as gallery | `E` Grab a seat → `goTo: 'personal'` |
| intro | Talk | experience.png crop 20,20,230 | Hawg | as gallery | none |
| pet | Talk | pet.png crop 20,10,230 | Personal Projects | as gallery | none |
| temp1 | Talk | temp1_with_table.png crop 12,10,200 | ??? | hey, yo | none |
| temp2 | Talk | temp2.png crop 50,20,240 | DJ Hog · Dance Party | as gallery | `E` "Drop the beat" / "Kill the music" (`isDancePartyActive()`) → `toggleDanceParty` |
| wardrobe | Helper `placard` | — | head/line/placard/closet variants as gallery | | `E` Try stuff on → `interaction.start({type:'marker-enter', nodeId, isDrama:false})`; `Q` Say it in American / Say it properly → toggle closet; `Escape` Don't show me this tip again → tipsOff; hidden `Shift+[KeyE]` → isDrama:true |
| wardrobe2 | Helper `placard` | — | as gallery | | same as wardrobe |
| drawboard | Helper `painter` | — | as gallery | | `E` Grab a spray can → existing drawboard `interaction.start`; `Escape` tips |
| last-door | Helper `teacher` | — | title-bar "Hog Help: Last door"; chalk lines as gallery | | `Escape` tips |
| tour/pet/personal `door` | Hint | — | — | — | `E` Go back → `goTo: 'main'` |

**Portrait crops** use the **existing** route assets: CSS `background-image` with `background-size`/`background-position` computed from the source px crop. No new portrait files.

**Helper art:** copy `.scratch/marker-interaction/helper_placard.png`, `helper_teacher.jpg` and `helper_painter.png` into `src/routes/_authed/main/-assets/`. Apply the gallery's crops via CSS (`object-fit` / `object-position` or a wrapper), not by editing the files.

**Tips off** (`encounterPrefs.tipsOff`): helpers don't render. A `Hint` shows the first visible choice instead (or `→ The end` for last-door). There's no in-game reset; it clears when the session ends. The `Q` and `Esc` hotkeys must only be live while that helper is visible.

## 5. Verification (implementer runs all; report outputs)

1. `vp check` and `vp test`: green, including the 2 new test files.
2. `pnpm verify:ds`: green. If it flags the scoped illustration colours, add the narrowest allowlist entry for `encounter-ui.css` and report it.
3. **Forbidden-pattern greps over the new and changed files** must return nothing: `filter:\s*blur`, `drop-shadow\(`, `transition-all`, `localStorage`, `font-family:(?!.*(Grandstander|Space Grotesk))`.
4. **Art-identical check:**
   - `git diff --stat -- convex/ 'src/**/*.gen.json' 'src/**/-assets/*.png'` shows no changes except the 3 added helper files.
   - Before/after screenshots of `/main` idle, taken via the running dev server on :3000.
5. **Manual checklist** in the browser on `localhost:3000/main`, with a screenshot for each:
   - [ ] Each sign sits idle and readable. Stepping on a marker plays tilt → chase → ta-da → hold.
   - [ ] Experience/application/café show the Talk box with the correct portrait. The typewriter runs the first time only, and E/Space/click completes it.
   - [ ] E fires the same action the old Pill did, for every node. The wardrobe's Shift+E dramatic entry still works without any visible row.
   - [ ] `Q` flips both wardrobe signs and the placard/balloon text. It persists after reload within the tab session.
   - [ ] `Esc` hides all helpers and shows the hint pill. A new tab brings them back.
   - [ ] Stepping off reverses within ~150ms, and walking A→B between markers swaps cleanly.
   - [ ] With reduced motion on (DevTools emulation), everything shows its final state instantly.
   - [ ] At 390px wide, the Talk box fits with 16px gutters and the helper scales down. No horizontal scroll.
6. Final report: changed/added files, command outputs, screenshot paths, and any deviation (there should be none).
