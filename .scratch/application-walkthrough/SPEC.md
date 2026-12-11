---
title: Application walkthrough — narrated hogs on the construction scene
owner-design: claude-opus-5-5 (all design decisions are final)
implementer: codex / gpt-6.2-sol (implementation only)
version: v1.3 (2026-12-11)
---

# Application walkthrough — implementation spec (v1)

The design is finished. You make zero design decisions. If something visual is not covered by this spec or the mockup, stop and ask (§11).

## 0. Read first, in this order

1. This spec, top to bottom.
2. The mockup, which is the visual and behavioural source of truth:
   - Build: `python3 -I .scratch/application-walkthrough/build-mockup.py`
   - Open: `.scratch/application-walkthrough/mockup.html` (self-contained, works from disk).
   - Deep links: `?stop=values&i=1`, `?stop=who&i=2` (box docked top), `?chips=1`, `?score=1`, plus `&w=600` / `&w=390`.
   - The dev bar (width, reduced motion, reset, mark all visited) is mockup-only. Do not port it.
3. `.scratch/application-walkthrough/script.json` — the narration content. Copy it, don't retype it.
4. `DESIGN.md` (surfaces, tokens, layer boundary, reduced motion).
5. `convex/_generated/ai/guidelines.md` before touching `convex/`.
6. Existing files you will change:
   - `src/routes/_authed/application/-scenery.tsx`
   - `src/routes/_authed/application/index.tsx`
   - `src/routes/_authed/-components/GlobalStateProvider.tsx`
   - `src/global.d.ts`
   - `convex/schema.ts`
7. Precedent for folder layout, tests and CSS import style: `src/routes/_authed/tour/-browser/` (`state.ts` + `state.test.ts`, `browser.css` imported from the root component).

**Conflict rule:** this spec wins over the mockup. If neither covers it, stop and ask.

**Do not load design-ideation skills** (`frontend-design`, `emil-design-eng`, `modern-web-guidance`, `animate`, …). They invite redesign. This is a port.

## 1. What we are building

On the application (construction) scene, each hog now *narrates* one section of the PostHog Product Engineer posting. When the player interacts with a hog's marker, the avatar walks to that marker and a docked **Split ledger** box (variant **D3**) opens: the left column ("PostHog wants") quotes the posting verbatim, and the right column ("I bring") types the author's answer with an evidence tag. The visitor advances with Space/Enter/click. At the end of a stop, a "Where next?" chip grid offers the other stops in any order. Visited stops get a ✓ (saved in Convex). On the first visit, an intro plays at the entrance. After all 5 stops are visited, a "Wrap up" chip plays a short outro and opens a **scorecard** dialog (fit label and evidence per section, plus CTAs). The original dossier dialog (`PosthogJobApplication`) stays reachable from every stop via "View in original spec".

The scene composition stays exactly as it is today. The only scene addition is one new hog (the "Blueprint Hog", a flipped, hue-shifted `hog_drill.png`) on the left scaffold, with its own marker.

**Final variant set:** D3 only. **Rejected, do not implement:** D1 "Scenery placard" and D2 "HUD subtitles", the wide side-scrolling world, and "Skip to answer" (D3 shows the quote and the answer together).

## 2. Hard rules

MUST:

1. Port the mockup CSS **verbatim** into `src/routes/_authed/application/-walkthrough/walkthrough.css`, adding only the `aw-` class prefix (§6).
2. Use only existing tokens (`var(--ph-*)`, `--notebook-bg`, `--foreground`, `--muted-foreground`, `--border`, `--ring`, `--radius-*`, `--shadow-*`, `--duration-*`, `--ease-*`, `--font-*`, `--z-*`). The only literal values allowed are the ones already literal in the mockup CSS (px sizes, `oklch(0.29 0.013 285.37)` is NOT used by D3, so it must not appear).
3. Render the narration box and chip grid **outside** the CSS-scaled scene (`Scene.Root`), as a `position: fixed` HUD overlay. Render the speaking carets **inside** the scene (children of the hog `Asset`s / a scene element for the avatar).
4. Keep all copy verbatim from `script.json` and §9.
5. Respect `prefers-reduced-motion: reduce` exactly as §7.8 says.
6. Pure logic lives in `walkthroughState.ts` with no Solid/DOM imports and has the tests listed in §5.

MUST NOT:

1. No `transition: all`, no Tailwind utility classes inside the new `aw-` surface (Tailwind is fine in `-scenery.tsx` where it already is).
2. No new shared UI primitives in `src/components/ui/`, no changes to `src/components/game-ui/`.
3. No portals for anything inside the scaled scene.
4. No new hotkeys beyond §7.6, no URL/search-param sync, no localStorage.
5. Do not move, resize, re-filter or reorder any existing scene asset. Do not change `MARKER_Y` / `POPOVER_Y`.
6. Do not change the existing dossier component `-PosthogJobApplication.tsx`.
7. No commit, push or PR.

## 3. Files

| Path | Kind | Exports / notes |
|---|---|---|
| `src/routes/_authed/application/-walkthrough/script.json` | new | Copy of `.scratch/application-walkthrough/script.json` **without** the `_note` key. |
| `src/routes/_authed/application/-walkthrough/types.ts` | new | Types from §4, verbatim. |
| `src/routes/_authed/application/-walkthrough/walkthroughState.ts` | new | Pure functions from §5. No framework imports. |
| `src/routes/_authed/application/-walkthrough/walkthroughState.test.ts` | new | Tests from §5 (`vite-plus/test`). |
| `src/routes/_authed/application/-walkthrough/typewriter.ts` | new | `createTypewriter()` (§7.4). DOM-free timing core. Tested in the same test file. |
| `src/routes/_authed/application/-walkthrough/store.ts` | new | Solid store + controller (`openStop`, `startIntro`, `next`, `leave`, `chooseChip`, `openOriginalSpec`, `wrapUp`). Owns walking, interaction start/finish and Convex calls. |
| `src/routes/_authed/application/-walkthrough/WalkthroughHud.tsx` | new | `<WalkthroughHud />`: narration box (§7.2), chips (§7.5). Imports `./walkthrough.css`. |
| `src/routes/_authed/application/-walkthrough/Scorecard.tsx` | new | Scorecard dialog body (§7.7). |
| `src/routes/_authed/application/-walkthrough/SpeakCaret.tsx` | new | `<SpeakCaret speaker="values" />`, a `<span class="aw-caret">` that sets `data-aw-speaking` on itself when active (§7.3). |
| `src/routes/_authed/application/-walkthrough/walkthrough.css` | new | Verbatim CSS port (§6). |
| `src/routes/_authed/application/-scenery.tsx` | edit | §8.1 |
| `src/routes/_authed/application/index.tsx` | edit | Mount `<WalkthroughHud />` as a sibling after `<Scene.Root>`. |
| `src/global.d.ts` | edit | Add the `'narration'` member to `InteractionData` (§8.3). |
| `src/routes/_authed/-components/GlobalStateProvider.tsx` | edit | `interaction.start` case `'narration'`; `player.autoWalkTo` (§8.4). |
| `convex/schema.ts` + `convex/applicationWalkthrough.ts` | edit / new | Visited progress (§8.5). |

## 4. Data model (`types.ts`, verbatim)

```ts
export type StopId = 'values' | 'who' | 'do' | 'requirements' | 'nice'
export type Speaker = 'hog' | 'me'
export type LineKind = 'say' | 'quote' | 'answer' | 'gap'
export type FitLabel = 'Strong fit' | 'Partial' | 'Gap, with plan'

export interface Line {
  id: string
  speaker?: Speaker // intro/outro lines omit it: they are always 'me'
  kind: LineKind
  lead?: string // only on 'quote'
  text: string
  tag?: string
}

export interface Stop {
  id: StopId
  hog: string
  asset: 'hog_donotcross' | 'hog_drill' | 'hog_truck' | 'hog_noting'
  assetVariant?: 'flipped'
  marker: string
  teaser: string
  sectionId: 'content-section-1' | 'content-section-2' | 'content-section-3' | 'content-section-4' | 'content-section-5'
  sectionTitle: string
  fit: { label: FitLabel; evidence: string }
  lines: Line[]
}

export interface Script {
  intro: { id: 'intro'; speaker: 'me'; sectionId: 'content-section-0'; sectionTitle: string; lines: Line[] }
  stops: Stop[]
  outro: {
    id: 'outro'
    lines: Line[]
    cta: {
      contact: { label: string; href: string }
      evidence: { label: string; href: string }
      next: { label: string; goTo: 'main' }
    }
  }
}

/** One press of Next. A 'pair' is a quote plus the 'me' answer/gap lines that follow it. */
export type Step = { pair: true; quote: Line; answers: Line[] } | { pair: false; line: Line }

export type SceneKind = 'intro' | 'stop' | 'outro'
export type Segment = { text: string; todo: boolean }
export type ChipTarget = StopId | 'wrap'
```

Load with `import script from './script.json'` and cast once: `export const SCRIPT = script as Script`.

## 5. Logic (`walkthroughState.ts`), pure, plus tests

```ts
export const STOP_X: Record<StopId | 'door', number> = { door: 10, values: 22, do: 30, who: 38, requirements: 58, nice: 78 }
export const DOCK_TOP: ReadonlySet<StopId> = new Set(['who'])
export const TYPE_CPS = 90

export function stepsFor(lines: Line[]): Step[]
export function splitTodo(text: string): Segment[]
export function chipTargets(fromId: StopId | null, visited: ReadonlySet<StopId>, order: StopId[]): ChipTarget[]
export function chipsCopy(fromId: StopId | null, visitedCount: number, total: number): { title: string; sub: string }
export function isComplete(visited: ReadonlySet<StopId>, total: number): boolean
export function dockFor(kind: SceneKind, stopId: StopId | null): 'top' | 'bottom'
export function speakerName(line: Line, stop: Stop | null): string // 'Me' or stop.hog
export function liveText(step: Step, stop: Stop | null): string     // aria-live text, see §7.2
export function scoreEvidenceSegments(evidence: string): Segment[]  // every 'TODO(you)' occurrence is its own todo segment
```

Rules (these copy the mockup's JS exactly):

- `stepsFor`: walk the lines in order. A `quote` starts a new pair. A following line with `speaker === 'me'` and kind `answer` or `gap` is appended to the open pair's `answers`. Any other line becomes `{ pair: false, line }` and closes the open pair.
- `splitTodo`: split at the **first** `TODO(you)`. Everything from it to the end is one todo segment. Drop empty segments.
- `chipTargets`: the stops in `order` minus `fromId`. If `isComplete`, prepend `'wrap'`.
- `chipsCopy`: title is `'Where next?'` when `fromId` is set, otherwise `'Where should we start?'`. The sub-line is the §9 string (the all-visited text when complete, otherwise the count text).
- `dockFor`: `'top'` only when `kind === 'stop'` and the stop is in `DOCK_TOP`.
- `liveText`: `${speakerName}: ${lead ? lead + '. ' : ''}${text}` for each line in the step, joined with a single space.

Required tests (`walkthroughState.test.ts`), one `it` each:

1. `stepsFor` pairs a quote with one following answer.
2. `stepsFor` pairs a quote with an answer **and** a following gap (use the `do` stop's `do-1q`, `do-1a`, `do-1g`).
3. `stepsFor` keeps a hog `say` line as an unpaired step.
4. `stepsFor` on every stop in `SCRIPT` gives these step counts: values 7, who 5, do 6, requirements 5, nice 4. Intro gives 4 and outro gives 2.
5. `splitTodo` with no TODO gives one non-todo segment.
6. `splitTodo('TODO(you): x')` gives one todo segment.
7. `splitTodo('a TODO(you): b')` gives `[{a , false}, {TODO(you): b, true}]`.
8. `chipTargets(null, ∅)` gives all 5 stops in script order.
9. `chipTargets('values', {values})` excludes `values`.
10. `chipTargets` with all 5 visited starts with `'wrap'`.
11. `chipsCopy` returns the §9 strings for 0/5, 2/5 and 5/5.
12. `dockFor('stop','who') === 'top'`; `dockFor('stop','values') === 'bottom'`; `dockFor('intro', null) === 'bottom'`.
13. `liveText` for a pair includes the hog name, the lead with a period, and `Me:`.
14. `scoreEvidenceSegments` marks every `TODO(you)` (the `do` stop has one, `nice` has one).
15. Every quote line in `SCRIPT` has a non-empty `lead`, and every `stop.sectionId` is unique.
16. Typewriter core (§7.4): at `t = 0` it reveals 0 chars; at `t = 1000ms` it reveals 90; `finish()` reveals everything and fires `onGroupDone` for every remaining group in order.

## 6. CSS port (`walkthrough.css`)

Port these mockup sections **verbatim**, in this order (line markers refer to `mockup.template.html` comments):

| Mockup section | Port? | Notes |
|---|---|---|
| `:root` tokens | **no** | They already exist in `src/styles/index.css`. |
| `Mockup-only control bar` | **no** | |
| `Scene: faithful port of …` (asset/scene/truck rules) | **no** | The real scene already renders these. |
| `Player (port of player.css …)` | **no** | |
| `Speaking caret` (`.caret`, `[data-speaking] > .caret`, `@keyframes bob`, the `.avatar[data-facing='left'] > .caret` rule, `[data-hog='requirements'] > .caret`) | **yes** | Rename to `.aw-caret`, `[data-aw-speaking]`, `@keyframes aw-bob`. The truck offset becomes `.aw-caret[data-aw-for='requirements'] { left: 43%; }`. Drop the avatar facing rule (§7.3). |
| `Speaker low in the frame` (`.box.d3[data-dock='top']`) | **yes** | → `.aw-box[data-dock='top'] { bottom: auto; top: 88px; }` |
| `Markers … + hover teaser` (`.pin`, `.pill`, `.teaser`, `.narrating .pin`) | **no** | The real `Marker.Pill` + `InteractiveNode.Popover` are used. Markers already hide while the player is locked. |
| `Shared narration bits` (`.box`, `.portrait`, `.speclabel`, `.lead`, `.quote`, `.tag`, `.gapchip`, `.todo`, `.todo:empty`, `.keycap`, `.ghost`, `.foot`, `.progress`, `.typed`) | **yes** | Drop the `.dev .hint` media rule. Drop `.portrait[data-flip]` here; keep the one inside chips (it's the same rule; keep exactly one copy). |
| `"Where next?" chips` | **yes** | Keep `.box .chip .portrait` as `.aw-box .aw-chip .aw-portrait`. |
| `D3 "Split ledger"` | **yes** | `.box.d3` → `.aw-box`. Replace `@container frame (max-width: 760px)` with `@media (max-width: 760px)`; the HUD is fixed to the window in the app. |
| `Modals` (`.modal`, `.sheet`, `.row`, `.fit`, `.spec`, `.note`) | **partial** | Port `.sheet header/.scroll/footer`, `.row`, `.fit`, the `@media (max-width: 560px)` rule. Do **not** port `.modal`/`.sheet` frame rules: the existing `InteractiveNode.Dialog` provides the frame. The scorecard root gets `.aw-sheet` and keeps the header/scroll/footer layout (§7.7). `.spec` and `.note` are mockup-only (the stub is replaced by the real dossier). |
| `Reduced motion` | **yes, rewritten** | Use `@media (prefers-reduced-motion: reduce) { … }` around the same declarations (the mockup's `.rm` class is a dev toggle): no caret bob, no box/sheet transform on enter, no `:active` transforms on `.aw-chip`/`.aw-keycap`. |

Class renames: `box→aw-box`, `ledger→aw-ledger`, `col→aw-col`, `colhead→aw-colhead`, `solo→aw-solo`, `portrait→aw-portrait`, `face→aw-face`, `speclabel→aw-speclabel`, `lead→aw-lead`, `quote→aw-quote`, `text→aw-text`, `tag→aw-tag`, `gapchip→aw-gapchip`, `todo→aw-todo`, `typed→aw-typed`, `keycap→aw-keycap`, `mustard→aw-mustard`, `ghost→aw-ghost`, `foot→aw-foot`, `spacer→aw-spacer`, `progress→aw-progress`, `chipsview→aw-chipsview`, `chips→aw-chips`, `chip→aw-chip`, `wrap→aw-wrap`, `tick→aw-tick`, `sheet→aw-sheet`, `row→aw-row`, `fit→aw-fit`, `caret→aw-caret`. Attribute names: `data-waiting`, `data-visited`, `data-dock`, `data-fit`, `data-flip` stay as is.

Asset URLs inside CSS (`--img-skin_default_idle` in `.face`): replace with a `style` prop set from `assets['/_authed/']['skin_default_idle.png'].src` (the route asset map in `@/routeAssets.gen`). Background-size stays `auto 100%`, position `0 0` (frame 0 of the idle sheet).

Allowed deviations: only the ones listed in this table.

## 7. Components and behaviour

### 7.1 Controller state (`store.ts`)

```ts
type Mode = 'idle' | 'walking' | 'narrate' | 'chips'
interface WalkthroughState {
  mode: Mode
  kind: SceneKind | null
  stopId: StopId | null
  steps: Step[]
  index: number
  typing: boolean
  lastStopId: StopId | null
}
```

`visited` comes from the Convex query (§8.5), not the store.

### 7.2 Narration box (`WalkthroughHud.tsx`)

DOM contract (pair step):

```html
<section class="aw-box" data-surface="paper" data-dock="bottom|top" aria-label="Narration" tabindex="-1">
  <div class="aw-ledger">
    <div class="aw-col">
      <div class="aw-colhead">
        <div class="aw-portrait" [data-flip]><img alt="" src="{hog png}"></div>
        <div><b>{stop.hog}</b><br><span>PostHog wants</span></div>
      </div>
      <div class="aw-speclabel">PostHog spec <em>· {stop.sectionTitle}</em></div>
      <blockquote class="aw-quote aw-text"><span class="aw-lead">{lead}.</span> <span class="aw-typed" aria-hidden="true">…segments…</span></blockquote>
    </div>
    <div class="aw-col" [data-waiting]>
      <div class="aw-colhead"><div class="aw-portrait"><div class="aw-face"></div></div><div><b>Me</b><br><span>I bring</span></div></div>
      <!-- per answer line: -->
      <div class="aw-text">[<span class="aw-gapchip">Gap</span>]<span class="aw-typed" aria-hidden="true">…</span></div>
      [<div><span class="aw-tag">{tag}</span></div>]
    </div>
  </div>
  <div class="aw-foot">
    <span class="aw-progress">{index+1} / {steps.length}</span>
    [<button class="aw-ghost" type="button">View in original spec</button>]   <!-- stops only -->
    <span class="aw-spacer"></span>
    <button class="aw-keycap" type="button">Leave <kbd>Esc</kbd></button>
    <button class="aw-keycap aw-mustard" type="button">Next <kbd>Space</kbd></button>
  </div>
</section>
<div class="sr-only" aria-live="polite">{liveText(step)}</div>
```

- Unpaired step: `.aw-solo` (portrait 56px + name in `.aw-speclabel` styled `color: var(--foreground)` + the line body), exactly like the mockup's `renderStep` else-branch. A hog `say` line shows the hog portrait; intro/outro lines show the `Me` face.
- `data-waiting` is on the right column until the left column finishes typing, then it is removed and the caret moves to the avatar.
- Typed text: one `<span>` per segment. The todo segment has class `aw-todo`. Empty spans stay hidden (`.aw-todo:empty`).
- Clicking anywhere on the box that isn't a button = Next.
- Enter animation: `[hidden]` → visible uses the ported opacity/transform transition (200ms `--ease-out`). Use `hidden` + `display:block` exactly as the mockup does (CSS already handles it). Line changes are **not** animated; only the typewriter runs.
- Focus: when the box opens, focus the box (`tabindex=-1`) with `preventScroll: true`. When chips open, focus the first chip.

### 7.3 Speaking caret

- `SpeakCaret` renders `<span class="aw-caret" data-aw-for={id} />`, and sets `data-aw-speaking` on itself when `store.speaker() === id` (CSS: `.aw-caret[data-aw-speaking] { opacity: 1; animation: … }`; port the mockup's `[data-speaking] > .caret` rule onto the caret itself).
- Hogs: place `<SpeakCaret for="values" />` etc. as the **child** of the corresponding hog `<Asset>` in `-scenery.tsx` (the truck already uses children for wheels). Mapping: `values` → `hog_donotcross.png`; `who` → the bottom `hog_drill.png` (x 30, y 68); `do` → the new Blueprint hog; `requirements` → `hog_truck.png`; `nice` → `hog_noting.png`.
- Avatar: a scene element rendered inside `data-interactive`, next to `<Scene.Players />`: `<div class="asset aw-avatar-caret-anchor" data-x={playerXAtNarrationStart} data-y={34} data-width={300} data-height={1}>` with `<SpeakCaret for="me" />` inside. `34` = 62 − (300 / 10.8) ≈ 34.2, the top of the 300px player box. Set `data-x` from `player.x` when the narration opens. The player is locked while narrating, so it never moves under the caret.
- Speaker rules: pair step → hog while the left column types, `me` after. Unpaired step → its speaker. Chips/idle → nobody.

### 7.4 Typewriter

- 90 chars/second (`TYPE_CPS`), driven by `requestAnimationFrame`. Groups type **sequentially** (left column, then right column). Within a group, segments fill in order.
- First Next press while typing → `finish()`: all text shown, all `onGroupDone` callbacks fire, so `data-waiting` is cleared and the caret moves to `me`. Second press → next step.
- Reduced motion: text appears instantly (call `finish()` synchronously on start).
- Cancel the rAF on step change, leave and unmount.

### 7.5 "Where next?" chips

Same box, with `class="aw-box"` and `data-dock="bottom"`. Content per the mockup's `showChips`:

```html
<div class="aw-chipsview"><h3>{title}</h3><p>{sub}</p>
  <div class="aw-chips">
    <!-- 'wrap' chip first when complete: -->
    <button class="aw-chip aw-wrap" type="button"><div class="aw-portrait"><div class="aw-face"></div></div><div><b>Wrap up</b><small>See my scorecard</small></div><kbd>{n}</kbd></button>
    <!-- per stop: -->
    <button class="aw-chip" type="button" [data-visited]>[<span class="aw-tick" aria-label="visited">✓</span>]<div class="aw-portrait" [data-flip]><img alt="" src="{hog}"></div><div><b>{sectionTitle}</b><small>{hog}</small></div><kbd>{n}</kbd></button>
  </div>
</div>
<div class="aw-foot" style="margin-top:10px">[<button class="aw-ghost">View in original spec</button>]<span class="aw-spacer"></span><button class="aw-keycap">Explore freely <kbd>Esc</kbd></button></div>
```

Move the inline `margin-top:10px` into the CSS as `.aw-chipsview + .aw-foot { margin-top: 10px; }` (no inline styles).

### 7.6 Input

| Input | When | Action |
|---|---|---|
| Space, Enter | `mode === 'narrate'`, focus not on Leave / View-in-spec | `next()` (finish typing, else advance, else end scene) |
| Click on box body | `narrate` | `next()` |
| Esc | `narrate` or `chips` | `leave()` |
| `1`–`9` | `chips` | choose `chipTargets[n-1]` |
| Marker pill / its hotkey (E) | any | `openStop(id)` |

Register keys with `createHotkey` from `@tanstack/solid-hotkeys` (same as the jump hotkey). Enable them only in the listed modes. The jump hotkey is already disabled while the player is locked, so Space can't jump during narration.

### 7.7 Scorecard

- New node in `-scenery.tsx`: `<InteractiveNode.Root id="walkthrough-scorecard"><InteractiveNode.Dialog class="gap-0"><Scorecard /></InteractiveNode.Dialog></InteractiveNode.Root>`. It has no marker or popover.
- `Scorecard` root: `<div class="aw-sheet" data-surface="paper">` with `<header>` (`DialogTitle` "My scorecard" + `<p>` sub-line + `DialogClose` rendered as `KeycapButton.Keycap hotkey="Escape"`, exactly like `PosthogJobApplication`'s header), `<div class="aw-scroll">` with 5 `.aw-row`s, and `<footer>` with the 3 CTAs.
- Row: `.aw-portrait` (hog) · `<div><b>{sectionTitle}</b><span>{evidence with .aw-todo spans}</span></div>` · `<span class="aw-fit" data-fit="{label}">{label}</span>`.
- CTAs: "Get in touch" and "Inspect the handcrafted-checkpoint" are `<a class="aw-keycap" target="_blank" rel="noopener noreferrer">` using the hrefs from `script.json`. **While an href still starts with `TODO(you)`, render it as a `<button class="aw-keycap" disabled title="{href}">` instead.** "Next scene ▸" is `aw-keycap aw-mustard` and navigates exactly like the existing door marker (`InteractiveNode.Marker.Pill goTo="main"`'s logic: reuse it by calling the same `setScene` + navigate path; if that path isn't reusable without refactoring, stop and ask).

### 7.8 Flows

1. **Scene enter:** once `interaction.isActive()` is false and the route has settled (400ms after mount), if the visited query has resolved and is empty → `startIntro()`. Otherwise do nothing.
2. **`startIntro()`:** lock via `interaction.start({ type: 'narration', nodeId: 'walkthrough' })`, steps = `stepsFor(intro.lines)` with `speaker: 'me'`, mode `narrate`, box at the bottom. When it ends → chips with `fromId = null`.
3. **`openStop(id)`:** if `mode` is `narrate` or `chips`, `leave()` first. Then `await player.autoWalkTo(STOP_X[id])` (mode `walking`, box hidden), then start narration (as in 2) with that stop's lines and `dockFor('stop', id)`. The `lastStopId` is set.
4. **End of a stop (Next on the last step):** call the `markVisited` mutation, then show chips with `fromId = id`. The interaction stays `narration` (player stays locked, markers stay hidden).
5. **`leave()`:** finish typing silently, hide the box, `interaction.finish()`. Not visited unless the last step was reached (step 4 already ran).
6. **Chip pick:** stop id → `openStop`; `'wrap'` → `autoWalkTo(4)` then the outro (unpaired `me` lines) → on its end, `interaction.finish()` and then `interaction.start({ type: 'dialog', nodeId: 'walkthrough-scorecard', onStart() {}, onFinish() {} })`.
7. **View in original spec:** remember the current step, then `interaction.start({ type: 'dialog', nodeId: <dossier node for the stop>, onStart() {}, onFinish: resume })`. `resume` restarts the `narration` interaction and re-renders the remembered step with the typewriter already finished. From chips, it returns to chips. Dossier node mapping: `values → hog-values`, `who → hog-role`, `do → hog-do` (new), `requirements → hog-requirements`, `nice → hog-nice-to-have`.
8. **Reduced motion:** `autoWalkTo` still walks (it's gameplay, not decoration). No caret bob, no box enter transform, instant typewriter.

## 8. Integration points (keep minimal)

### 8.1 `-scenery.tsx`

1. Add `<SpeakCaret for=… />` children to the 5 hog `Asset`s (§7.3). Nothing else on those assets changes.
2. Add the Blueprint hog inside the second `data-scaffold` group, after the ladder:
   `<Asset routeId="/_authed/application/" asset="hog_drill.png" scale={0.3} x={31} y={13} class="aw-hog-flip"><SpeakCaret for="do" /></Asset>`.
   CSS in `walkthrough.css`: `.aw-hog-flip::after { scale: -1 1; transform-origin: center; filter: hue-rotate(28deg) saturate(1.1); }` (port of the mockup's `.a-flip::after`).
3. Marker changes, for each existing hog node: `label` = `stop.marker` from the script, and `onInteract={() => walkthrough.openStop('<id>')}` instead of `openSectionDialog`. Keep `ApplicationDialog` children (the dossier is still opened by §7.8.7).
4. Popover description text = `stop.teaser`. Popover titles stay as they are today.
5. New node `hog-do`: marker at `x={30} y={MARKER_Y}`, label `See the job`, `onInteract → openStop('do')`, popover at `anchorX={30} anchorY={POPOVER_Y}` with `positionerProps={{ side: 'top', align: 'center', class: 'max-w-96' }}`, title `What You'll Be Doing`, description = `do` teaser, and `<ApplicationDialog section="content-section-3" … />`.
6. New node `walkthrough-scorecard` (§7.7).
7. Avatar caret anchor (§7.3).
8. Remove `openSectionDialog` if it becomes unused.

### 8.2 `index.tsx`

```tsx
<>
  <Scene.Root>…unchanged…</Scene.Root>
  <WalkthroughHud />
</>
```

### 8.3 `global.d.ts`

Add `| { type: 'narration'; nodeId: string }` to `InteractionData`.

### 8.4 `GlobalStateProvider.tsx`

1. `interaction.start`: add `case 'narration': { root.dataset.activeNode = initialData.nodeId; break }`. `start` already locks the player; `finish` already unlocks it and clears `activeNode`.
2. `player.autoWalkTo(x: number): Promise<void>` (add it to the `MyPlayer` type in `global.d.ts`):
   - Extract the body of the held-keys effect into a local `applyMovement(walking: boolean, running: boolean, direction: MovementDirection)` (same `batch` + same three mutations). The held-keys effect then calls it. No behaviour change for keyboard play.
   - `autoWalkTo`: if `|x − player.x| < 0.5` resolve immediately. Otherwise `applyMovement(true, |x − player.x| > 20, sign)`, poll `player.x` every animation frame, and when it reaches or passes `x`, call `applyMovement(false, false, 0)` and resolve.
   - Cancel (stop movement, resolve) if any movement key is pressed during the walk or the scene changes.
   - Clamp `x` to the scene's `walkableMinX..walkableMaxX`.

### 8.5 Convex progress

- `schema.ts`: `application_walkthrough: defineTable({ userId: v.id('users'), visited: v.array(v.union(v.literal('values'), v.literal('who'), v.literal('do'), v.literal('requirements'), v.literal('nice'))) }).index('by_user', ['userId'])`
- `convex/applicationWalkthrough.ts`:
  - `getMyVisited` query → `StopId[]` (empty array when no row).
  - `markVisited` mutation `{ stopId }` → upsert and add the stop id if missing (keep the array unique).
  - Resolve the current user exactly the way `getMyHat` / `updateHat` in `convex/gameState.ts` do.
- Client: `useQuery(api.applicationWalkthrough.getMyVisited, {})` and `useMutation(...markVisited)` (`convex-solidjs`, as elsewhere).

## 9. Copy deck (verbatim)

Narration content: `script.json` (do not edit; `TODO(you)` placeholders are intentional and render highlighted).

UI strings:

| Where | String |
|---|---|
| Ledger left column sub-label | `PostHog wants` |
| Ledger right column sub-label | `I bring` |
| Right column name | `Me` |
| Spec label | `PostHog spec` + ` · {sectionTitle}` (inside `<em>`) |
| Gap chip | `Gap` |
| Footer link | `View in original spec` |
| Footer keys | `Leave` + kbd `Esc`; `Next` + kbd `Space` |
| Chips title (from stop / at start) | `Where next?` / `Where should we start?` |
| Chips sub (not complete) | `{n} of 5 sections visited. Pick any. There's no fixed order.` |
| Chips sub (complete) | `Every hog visited. Wrap up for my scorecard, or revisit any stop.` |
| Wrap chip | `Wrap up` / `See my scorecard` |
| Chips footer key | `Explore freely` + kbd `Esc` |
| Visited tick aria-label | `visited` |
| Scorecard title / sub | `My scorecard` / `Every section of the PostHog Product Engineer posting, rated honestly.` |
| Scorecard CTAs | from `script.json` `outro.cta` (`Get in touch`, `Inspect the handcrafted-checkpoint`, `Next scene` + ` ▸`) |
| Box aria-label | `Narration` |
| Blueprint popover title | `What You'll Be Doing` |

Typography of apostrophes: keep `script.json` as is (straight `'`).

## 10. Done = all green

1. `vp install`, then `vp check`, `vp test`, `vp build`: all pass.
2. `vp run verify:ds` passes.
3. Forbidden-pattern greps return nothing:
   ```sh
   rg -n "transition:\s*all" src/routes/_authed/application/-walkthrough
   rg -n "class=\"[^\"]*\b(flex|grid|p-|m-|text-|bg-|border-)" src/routes/_authed/application/-walkthrough/*.tsx
   rg -n "localStorage|sessionStorage" src/routes/_authed/application/-walkthrough
   rg -n "oklch\(" src/routes/_authed/application/-walkthrough/walkthrough.css
   rg -n "Portal" src/routes/_authed/application/-walkthrough
   rg -n "D1|D2|Scenery placard|HUD subtitles|Skip to answer" src/routes/_authed/application
   ```
4. Visual parity, side by side with the mockup at 1440×900, for: values step 2, who step 3 (docked top), do step 2 (gap chip), chips after values, scorecard. Report the measured computed styles of `.aw-box` (width, padding, border, radius, shadow), `.aw-col` padding, `.aw-text` font-size/line-height, `.aw-chip` size, and the caret's position relative to each hog.
5. Zero console errors from the new code.
6. Manual checklist:
   1. Fresh user: entering the application scene plays the intro once, then shows "Where should we start?" with 5 chips.
   2. Choosing a chip walks the avatar to the marker, then the ledger opens with the hog caret bobbing.
   3. Space completes typing (both columns), the next Space advances. A click on the box does the same.
   4. The right column stays faded until the left finishes, then the caret jumps to the avatar.
   5. The `who` stop docks the box at the top, below the ActionBar, and the bottom Drill Hog stays visible.
   6. Esc mid-stop closes and the stop is **not** ticked. Finishing the last step ticks it (chips + marker popover unaffected) and the tick survives a reload.
   7. Number keys pick chips. With all 5 visited, `1` = Wrap up.
   8. Wrap up: the avatar walks to the entrance, 2 outro lines play, then the scorecard opens. Esc closes it. TODO hrefs render disabled.
   9. "View in original spec" opens the dossier at the right section. Closing it returns to the same step (already fully typed) or to chips.
   10. Pressing E at a marker opens that stop.
   11. Arrow keys during auto-walk cancel it cleanly.
   12. Space never makes the avatar jump while the box is open.
   13. Reduced motion: no bob, instant text, no box slide. Walking still happens.
   14. The Blueprint Hog appears on the left scaffold, flipped and green-tinted. No other asset moved (compare a screenshot to `main`).
   15. Re-entering the scene after visiting anything does not auto-play the intro.

## 11. Stop conditions

- Stop and ask on anything visual or design-related that the spec and mockup don't answer.
- Settle mechanical, non-visual gaps by copying the mockup's behaviour and list each one under **Assumptions** in your report.
- Stop and ask if reusing the door's scene-change logic for "Next scene" needs a refactor (§7.7), or if `autoWalkTo` can't be built without changing the game loop.
- Report: gate results (with output), parity measurements, Assumptions, open questions.

## Resolved questions

- **v1.3 — the report's parity gaps** are fixed in §14.
- **v1.2 — Q2 (codex): intro step 2 is a `quote` with no `lead` and no hog. How should it render?** As a solo **Me** line. The script stays verbatim. See §13, which supersedes the matching parts of §5 and §7.2.
- **v1.1 — Q1 (codex): may the door's scene-change logic be extracted for the scorecard's "Next scene"?** Yes. See §12.1, which supersedes the "Next scene" sentence in §7.7.

# v1.1 — Shared scene-change helper (supersedes the "Next scene" part of §7.7)

## 12.1 Extract the door transition

1. Move the `if (props.goTo) { … }` body of `Pill`'s `onPress` in `src/routes/_authed/-components/interactive-layer/InteractiveNode.marker.tsx` into one shared function. Copy it verbatim, keeping the same order of calls, the view transition, `try/catch/finally`, and `exitMarker`.
   - Shape: `export function useSceneChange(): (opts: { nodeId: string; goTo: CurrentScene; dramatic?: boolean; fromScene: CurrentScene }) => Promise<void>`. It is a hook because it needs `useNavigate`, `useGlobalState` and `useSingleFlightMutation(api.gameState.setScene)`.
   - Location: `src/routes/_authed/-components/interactive-layer/useSceneChange.ts`. Export it from the interactive-layer `index.ts`.
   - `lastKnownX` rule stays: `goTo === 'main' ? SCENE[fromScene].playerInitialX : player.x`.
2. `Pill` calls it as `await sceneChange({ nodeId: id, goTo: props.goTo, dramatic: props.dramatic, fromScene: sceneName })`. **No behaviour change for any existing marker.** Checklist item 16 below verifies this.
3. Scorecard "Next scene ▸" (`onClick`), in this order:
   1. `interaction.finish()` (closes the scorecard dialog; the dialog's `onFinish` is a no-op).
   2. `await player.autoWalkTo(STOP_X.door)` (x 10, the door marker, so the player collides with it as a keyboard user would).
   3. `await sceneChange({ nodeId: 'door', goTo: 'main', fromScene: 'application' })`.
4. Checklist additions (§10.6):
   16. The door marker ("Go back") and every other `goTo` marker on all scenes still change scenes exactly as before: same hop animation, same slide-top view transition, and the player lands at `playerInitialX` on main.
   17. Scorecard → "Next scene ▸": the dialog closes, the avatar walks to the door, then the same door transition plays to main.

# v1.2 — Quotes spoken by "me" (supersedes parts of §5 and §7.2)

The mockup has already been fixed (`?intro=1&i=1`). Port this behaviour.

## 13.1 Pairing (§5 `stepsFor`)
A `quote` starts a pair **only when `speaker === 'hog'`**. A quote line spoken by `me` (intro lines carry no `speaker`, so they are normalised to `'me'`) becomes `{ pair: false, line }`. Step counts in test 4 stay the same (intro = 4).

## 13.2 Rendering (§7.2)
- The quote body renders `<span class="aw-lead">{lead}.</span> ` **only when `lead` is set**. Otherwise the `<blockquote class="aw-quote aw-text">` holds just the typed text.
- The spec label uses the scene's section title. For the intro that is `script.intro.sectionTitle` (`About PostHog`), so intro step 2 reads `PostHog spec · About PostHog` inside the `.aw-solo` layout, with the Me face portrait.
- Outro lines have no quotes, so this case doesn't arise for them.

## 13.3 Tests (replace §5 test 15, add 17)
15. Every quote line **in `SCRIPT.stops`** has a non-empty `lead`, and every `stop.sectionId` is unique.
17. `stepsFor` on the intro lines (normalised to `speaker: 'me'`) gives 4 unpaired steps, and step 2's line has `kind === 'quote'`.

## 13.4 Checklist addition (§10.6)
18. Intro step 2 shows the Me portrait, `PostHog spec · About PostHog`, and the quote without a lead. Nothing reads `undefined`.

# v1.3 — Parity and gate fix-ups (from the v1.2 report)

Fix only these. Do not touch anything else. For each item, give **measured before/after** evidence.

## 14.1 `vp check`: no new formatting issues
The clean `HEAD` has 214 pre-existing formatting issues, and the branch has 230. Run `vp fmt` **only on files this feature created or changed** (the `-walkthrough/` folder, `-scenery.tsx`, `index.tsx`, `GlobalStateProvider.tsx`, `global.d.ts`, `interactive-layer/*` files you touched, `convex/applicationWalkthrough.ts`, `convex/schema.ts`, `convex/fields.ts`). Never format unrelated files. Gate: `vp check` reports **≤ 214** issues and none of them are in the files above. Show the count before and after.

## 14.2 Box height: +13.5 px vs mockup
The app box is 274 / 306 px; the mockup is 260.5 / 292.5 px (values step 2, do step 2). Find the cause by comparing computed styles of every child of `.aw-box` (`.aw-colhead`, `.aw-speclabel`, `.aw-quote`, `.aw-text`, `.aw-tag`, `.aw-foot`, keycaps, `kbd`) between the app and the mockup. Likely suspects: Tailwind preflight or global `blockquote`/`p`/`kbd`/`button` styles leaking in (margins, line-height, font-size), or the `<br>` in `.aw-colhead`. Neutralise the leak **inside `walkthrough.css` under `.aw-box`** (for example `margin: 0` on `blockquote`, or an explicit `line-height` on the element the mockup gets from inheritance). Do not change any mockup-ported value. Gate: both heights within ±1 px of the mockup. Report the culprit property.

## 14.3 Scorecard sheet: 1289 px wide vs 760 px
The scorecard must be the mockup's sheet: `width: min(760px, 100%)`, `max-height: calc(100vh - 80px)`, header/scroll/footer layout. The existing `InteractiveNode.Dialog` frame is stretching it.
- Give `.aw-sheet` `width: min(760px, 100%)` and `max-height: calc(100vh - 80px)` (the mockup's `.sheet` values), and center it inside the dialog the way the dialog frame allows (`margin-inline: auto`).
- If the `InteractiveNode.Dialog` frame itself still paints a full-width card/backdrop around the sheet (a second border/background), pass a class through `InteractiveNode.Dialog`'s existing `class` prop to make the frame transparent and borderless (as `ApplicationDialog` passes `class="gap-0"`). Do not edit `InteractiveNode.dialog.tsx` or `Dialog.layer.tsx`.
- If neither works without editing those shared files, **stop and ask**.
Gate: the sheet measures 760 px wide at 1440×900, and its height is within ±2 px of the mockup's 610 px (content-driven). Show a screenshot.

## 14.4 Assumptions accepted
- E routes to the nearest overlapping marker; clicks select the clicked marker: accepted.
- Arrow keys cancel auto-walk into free movement: accepted.
- The scoped override for Tailwind's `[hidden]` reset: accepted, as long as it lives in `walkthrough.css` under an `.aw-` selector.
