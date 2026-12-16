---
title: /personal — "Climbing hall" (variant A) production port
owner-design: claude-opus-5-5 (all design decisions are final)
implementer: gpt-6.3-astra (implementation only)
version: v1 (2026-12-13)
---

# /personal Climbing hall — implementation spec (v1)

The design is finished. You make zero design decisions. If something visual is not covered by this spec or the mockup, stop and ask (§11).

## 0. Read first, in this order

1. This spec, top to bottom.
2. The mockup is the visual and behavioural source of truth. **Only variant A counts.**
   - Build it: `python3 -I .scratch/personal/build-mockup.py`. This needs the art in `/Users/msv/Downloads/hhhh` and the fonts in `/tmp/personal-check`. If the fonts are missing it only warns. `mockup.html` is already built, so you can open it as-is.
   - Open `.scratch/personal/mockup.html?v=A` from disk. Use `&w=390` for phone width, and `&at=tv` / `&open=tv&tape=0` / `&open=education` as deep links.
   - Source you port from: `.scratch/personal/mockup.template.html`. All line numbers below refer to this file. Every range also has a unique anchor string, and the anchor wins if lines drift.
   - Its behaviour tests are `.scratch/personal/stairs-test.js` and `smoke-test.js` (Playwright, mockup-only). §5 ports their assertions to Vitest.
3. `DESIGN.md`: surfaces, tokens, layer boundary, reduced motion.
4. Files you will change or read (exact):
   - `src/routes/_authed/personal/index.tsx` (rewrite, §8.1)
   - `src/routes/_authed/personal/-scenery.tsx` (**delete**, §8.2)
   - `src/routes/_authed/tour/index.tsx` (read only: the `loader`/`head` preload pattern you copy)
   - `src/components/game-ui/DebugPanel.tsx:315-329` `teleportToScene` and `src/routes/_authed/-components/interactive-layer/useSceneChange.ts` (read only: the exit sequence you mirror, §7.9)
   - `src/routes/_authed/-components/GlobalStateProvider.tsx` (read only: `createPlayer` → `setLocked`, `createScene` → `scene.ref`, `useAnimationManager` → `exitMarker` unlocks the player at the end, `createMovement` → held keys are ignored while locked)
   - `src/routeAssets.gen.ts` (generated. It regenerates when `vp dev` / `vp build` runs. Never hand-edit it.)
5. Precedent for the folder layout, tests and CSS import style: `src/routes/_authed/application/-walkthrough/` (`walkthroughState.ts` + `walkthroughState.test.ts`, with `walkthrough.css` imported from the component).

**Conflict rule:** this spec wins over the mockup. If neither covers something, stop and ask.

**Do not load design-ideation skills** (`frontend-design`, `emil-design-eng`, `modern-web-guidance`, `animate`, …). They invite redesign, and this is a port.

**Shared checkout.** Work in `/Users/msv/codeforfun/prehog` directly, with no worktree. Keep the user's uncommitted changes as they are: `AGENTS.md`, `GLOSSARY.md`, `src/routes/_authed/route.tsx`, `src/routes/_authed/-components/interactive-layer/Popover.layer.tsx`, and everything in `.scratch/personal/`. Do not edit, revert, stage or format them.

## 1. What we are building

`/personal` becomes a **single-player side-scrolling platformer hall**, "Climbing hall" (mockup variant **A**). It has its own 2D physics: walking, jumping, a climbing wall, a ladder, and **automatic open stairs** from the loft down to the floor. You walk up them with ← and down them with →. The floor passes under them, and ↓ held while walking keeps you on the floor. It also has click/tap-to-walk route planning, a touch pad, a "Walk to…" HUD select, and these interactive things:

- **Education** notebook and **Hobbies** notebook (paper dialogs with `[Author copy]` placeholder slots).
- A playable **drum kit**: jam mode with keys F D S A J K L, plus a WebAudio synth.
- A **TV** dialog with 5 VHS tapes rendered as placeholder canvas footage, with play/pause, eject, fullscreen and mute.
- **7 secrets**: 6 props, plus the Konami code that toggles the dyno skin. They are counted in the HUD and remembered in `localStorage`.
- A real **"← Go back"** door that leaves for `/main` through the app's scene change.

The app's 1D engine (`useGameLoop`, `Player.Me`, `Scene.Root`, markers and popover layers) is **not used** to render this scene. The hall runs its own engine inside the route and keeps the app's player locked while mounted (§8.3).

**Final variant set:** A "Climbing hall" only. **Rejected, do not implement:** B "Tour strip", C "Backstage" (`levelB`, `levelC`, template lines 418–499), and all mockup dev chrome (§2).

## 2. Hard rules

MUST:

1. Port the mockup CSS **verbatim** with the script in §6. The only hand edits allowed are the ones in §6.3.
2. Port the mockup JS **behaviour-identically**, from the anchors in §5 and §7, into typed TS. The only allowed changes are the ones listed per module (state moved from module globals onto objects, `pp-` class prefixes, routeAssets URLs, the exit, and the DEV hook).
3. Use only existing tokens. The CSS script maps the mockup's private `--hud*` / `--paper-ink` aliases onto the app's surface tokens (§6.2). Literal values that are already literal in the mockup stay as they are (`#000`, px sizes, the three `oklch()` in CSS, the drum-SVG and canvas colours in TS).
4. Declare surfaces in the markup: `.pp-root` is `data-surface="hud"`. `.pp-pop` and `.pp-toast` are `data-surface="scenery"`. Each `<dialog>` and each `.pp-sheet` is `data-surface="paper"`.
5. Respect `prefers-reduced-motion: reduce` exactly like the mockup's `rm` flag. It is read from `matchMedia` at mount and updated on its `change` event.
6. Keep every user-visible string verbatim (§9), including the approved `[Author copy]`, `[BAND NAME]`, `[Venue · year]`, `[… EMBED HERE]` placeholders.
7. Pure logic (level, nav, physics, autopilot, camera, Konami) lives in framework-free, DOM-free modules with the tests in §5.

MUST NOT:

1. No mockup dev chrome: no `.dev` bar, no variant or width switcher, no Reduced-motion checkbox, no Reset button, no `.frame` border or `--frame-w`, and no URL params (`v`, `w`, `rm`, `at`, `open`, `tape`). There is no `history.replaceState`.
2. No B/C level code, names or copy.
3. No `transition: all`, and no Tailwind utility classes inside the `pp-` surface. The only Tailwind-free file is the CSS port. The `.tsx` uses the `pp-` classes.
4. No new shared UI primitives, and no imports from `@/components/ui/*` or `@/components/game-ui/*` inside `-hall/`. The mockup's own `.keycap` is ported as `.pp-keycap`.
5. No portals. Pop, toast and pad are absolutely positioned inside `.pp-viewport`, as in the mockup. Dialogs are native `<dialog>` elements inside `.pp-root`.
6. No changes to the app engine files (`GlobalStateProvider.tsx`, `useGameLoop.ts`, `GameState.ts`, `Scene.tsx`, the `interactive-layer/*`), to `src/lib/constants.ts` (`SCENE.personal` stays as it is), to `convex/`, or to other scenes.
7. No new hotkeys beyond the mockup's. No new persistence beyond the mockup's `localStorage` key.
8. No commit, push or PR.

## 3. Files

All new files live under `src/routes/_authed/personal/-hall/`. TanStack Router ignores folders that start with `-`.

| Path | Kind | Exports / notes |
|---|---|---|
| `personal/-assets/*.webp` (20 files) | new | Generated by the §3.1 script. Never hand-made. |
| `-hall/personal.css` | new | Generated by the §6 script, plus the §6.3 edits. |
| `-hall/assets.ts` | new | `HALL_ASSETS: Record<AssetKey, { src: string; width: number; height: number }>` built from `assets` in `@/routeAssets.gen` (§4.3). |
| `-hall/copy.ts` | new | `COPY`, `SECRET_IDS`, `TITLE`, `DRUMS`, `TAPES` (metadata only), `HUD_COPY` (§9). |
| `-hall/level.ts` | new | Types (§4.1), `leftWing`, `levelA`, `prepareLevel` (stair expansion + `cx`). Pure. |
| `-hall/nav.ts` | new | `platAt`, `climbAt`, `below`, `buildGraph`, `edgeCost`, `route`. Pure. |
| `-hall/physics.ts` | new | Constants, `createPlayerState`, `step`, `canStepUp`, `placePlayer`. Pure. |
| `-hall/autopilot.ts` | new | `planGoTo`, `autoCommand`. Pure. |
| `-hall/camera.ts` | new | `measureScale`, `camTarget`. Pure. |
| `-hall/secrets.ts` | new | `loadSecrets`, `saveSecrets` (try/catch `localStorage`), `pushKonami` (pure). |
| `-hall/audio.ts` | new | WebAudio synth: `audio`, `blip`, `noise`, `tone`, `VOICE`, `sfx`. Lazily creates the context. |
| `-hall/tvScreen.ts` | new | TV state + canvas draw functions + `TAPE_DRAW` (array index → draw fn). |
| `-hall/engine.ts` | new | `createHallEngine(refs, opts)`: DOM build, RAF loop, input, popover, toast, eggs, jam, notebook/TV dialog wiring. Imperative DOM (§7). |
| `-hall/PersonalHall.tsx` | new | `<PersonalHall />`: static DOM skeleton (§7.1), mounts the engine, the exit (§7.9), the player lock (§8.3). Imports `./personal.css`. |
| `-hall/hall.test.ts` | new | Tests from §5 (`vite-plus/test`). |
| `personal/index.tsx` | rewrite | §8.1 |
| `personal/-scenery.tsx` | delete | §8.2 |
| `src/routeAssets.gen.ts` | regenerated | By the plugin only. |

### 3.1 Asset import (run once, from the repo root)

This uses the same sources and `magick` arguments as `build-mockup.py` (it was dry-run by the planner and wrote 20 files, 524 KB):

```sh
python3 -I - src/routes/_authed/personal/-assets <<'PY'
from pathlib import Path
import subprocess, sys, zipfile
HH = Path('/Users/msv/Downloads/hhhh')
OUT = Path(sys.argv[1])
def hoglito(n):
    z = zipfile.ZipFile(HH / ('Hoglitos.zip' if n == 1 else f'Hoglitos {n}.zip'))
    return z.read([m for m in z.namelist() if m.endswith('.png')][0])
IMG = {
    'tv': (HH / 'Group 144795.png', ['-resize', '900x']),
    **{f'tape{i}': (HH / f'Group {n}.png', ['-trim', '-resize', '420x']) for i, n in enumerate([144802, 144804, 144805, 144806, 144807])},
    'swing': (HH / 'Group 144809.png', ['-resize', '620x']),
    'holds': (HH / 'Group 8956.png', ['-crop', '640x1055+0+0', '+repage', '-resize', '320x']),
    'belayer': (HH / 'on-belay.png', ['-resize', '300x']),
    'roper': (HH / 'belay-on.png', ['-resize', '160x']),
    'car': (HH / 'Layer_group.png', ['-resize', '620x']),
    'reader': (HH / 'Layer_group 2.png', ['-resize', '300x']),
    'bookhead': (HH / 'Layer_group 3.png', ['-resize', '240x']),
    'conspiracy': (HH / 'Group.png', ['-resize', '440x']),
    'teacher': (lambda: hoglito(8), ['-trim', '-resize', '560x']),
    'scientist': (lambda: hoglito(3), ['-trim', '-resize', '460x']),
    'popcorn': (lambda: hoglito(2), ['-trim', '-resize', '440x']),
    'hoops': (lambda: hoglito(7), ['-trim', '-resize', '460x']),
    'rocket': (lambda: hoglito(6), ['-trim', '-resize', '420x']),
    'cactus': (lambda: hoglito(1), ['-trim', '-resize', '420x']),
}
missing = [str(s) for s, _ in IMG.values() if isinstance(s, Path) and not s.exists()]
if missing: sys.exit('missing assets:\n  ' + '\n  '.join(missing))
OUT.mkdir(parents=True, exist_ok=True)
for key, (src, args) in IMG.items():
    data = src() if callable(src) else src.read_bytes()
    (OUT / f'{key}.webp').write_bytes(subprocess.check_output(['magick', '-', *args, '-quality', '86', 'webp:-'], input=data))
print(f'wrote {len(IMG)} files to {OUT}')
PY
```

Expected output: `wrote 20 files to src/routes/_authed/personal/-assets`. The files are `tv, tape0…tape4, swing, holds, belayer, roper, car, reader, bookhead, conspiracy, teacher, scientist, popcorn, hoops, rocket, cactus` (`.webp`). If any source is missing, stop (§11).

## 4. Data model

### 4.1 Types (`level.ts`, verbatim)

```ts
export type Look = 'beam' | 'plank' | 'box' | 'tread'
export interface Platform { id: string; x: number; w: number; y: number; solid?: boolean; look?: Look; stair?: Stair; cx?: number }
export interface Stair { from: string; x: number; top: number; bottom: number; n: number; run: number; dir: 1 | -1; treads?: Platform[]; chain?: Platform[]; foot?: number }
export interface Climb { x: number; w: number; top: number; bottom: number; look: 'wall' | 'ladder' }
export interface Prop { k: AssetKey; x: number; b: number; w: number; z?: 'behind' | 'front'; hit?: ThingId; tv?: 1 }
export type ThingId = 'door' | 'education' | 'hobbies' | 'drums' | 'tv' | 'reader' | 'swing' | 'conspiracy' | 'car' | 'hoops' | 'rocket'
export interface Thing { id: ThingId; x: number; y: number; r?: number; pill?: string }
export interface Level {
  W: number; H: number; GY: number; name: string
  stairs: Stair[]
  title: { x: number; y: number; h: string; p: string }
  labels: { x: number; y: number; t: string }[]
  platforms: Platform[]; climbs: Climb[]
  posts: { x: number; top: number; bottom: number }[]
  spots: { x: number; top: number; h: number }[]
  amps: { x: number; y: number; w: number; h: number }[]
  props: Prop[]; kit: { x: number; b: number; w: number }; things: Thing[]
  start: { x: number; y: number }
}
```

`AssetKey` comes from `assets.ts` (§4.3).

### 4.2 Level data

- `leftWing(GY)` is template **353–371** (anchor `function leftWing(GY) {`), verbatim.
- `TITLE` is template **372** (anchor `const TITLE = {`), verbatim, and moves to `copy.ts`.
- `levelA()` is template **374–416** (anchor `function levelA() {`), verbatim. Its return value is typed `Level`.
- `prepareLevel(L)` is template **534–545**, the stair expansion inside `build` (anchor `// stairs become real tread platforms`), plus line **591** (`L.platforms.forEach((p) => (p.cx = p.x + p.w / 2))`). It mutates and returns `L`. The tread ids stay `'tread' + i`.

Derived values for the shipped level (asserted in §5): there are 5 treads, the foot is `5225`, and the chain is `[loft, tread1…tread5, ground]`.

### 4.3 Assets (`assets.ts`)

`AssetKey` is the union of the keys below. Every entry is `{ src, width, height }` from `assets[routeId][file]` (`.src`, `.size.width`, `.size.height`):

| Key | routeId | file |
|---|---|---|
| `wall` | `/_authed/tour/` | `Plaster_08-256x256.png` |
| `wood` | `/_authed/tour/` | `Wood_13-256x256.png` |
| `dirt` | `/_authed/tour/` | `Dirt_05-128x128.png` |
| `plank` | `/_authed/tour/` | `Wood_07-256x256.png` |
| `beam` | `/_authed/application/` | `pilar.png` |
| `evo` | `/_authed/tour/` | `evolution.png` |
| `walk` / `idle` / `jump` | `/_authed/` | `skin_default_walk.png` / `skin_default_idle.png` / `skin_default_jump.png` |
| `dwalk` / `didle` / `djump` | `/_authed/` | `skin_dyno_walk.png` / `skin_dyno_idle.png` / `skin_dyno_jump.png` |
| the 20 keys from §3.1 | `/_authed/personal/` | `<key>.webp` |

The mockup's `shadow` key is unused, so it is not ported.

## 5. Logic (pure modules) and tests

**General porting rule:** copy each function body as it is and add types. The only refactor allowed is moving the mockup's module-level mutable state onto parameters or objects, exactly as listed here. Keep every constant, threshold, epsilon and comparison operator identical.

| Module | Template source (lines · anchor) | Allowed refactor |
|---|---|---|
| `physics.ts` | 505–506 `const VIEW_H = 1080, FEET = 272;` · 509 `const P = {` · 645–650 `function platAt` … `function climbAt` · 661–744 `let jumpLatch` … `function canStepUp` | `P` becomes `createPlayerState()`, with `jumpLatch` → `P.jumpLatch` and `keys.has('upheld')` / `keys.add/delete('upheld')` → `P.upHeld` (boolean). `step(P, L, inp, dt, ctx: { jam: boolean; auto: boolean; onClimbStart(): void })` replaces the globals `jam`, `auto` and `onClimbStart()`. `placePlayer(P, L, x, y)` drops the `snapCam()` call, which the engine makes after calling it. `platAt` / `climbAt` live in `nav.ts` and take `L`. |
| `nav.ts` | 645 `platAt` · 650 `climbAt` · 749–794 `let GRAPH = [];` … `function route` | `GRAPH` becomes a returned `Edge[]`. `buildGraph(L): Edge[]`, `route(L, graph, from, to, x0, x1)`. |
| `autopilot.ts` | 795–830 `function goTo` … `function runAuto` | `planGoTo(L, graph, P, x, plat, then?)` returns `Auto \| null`. A `null` result means the engine shows the "Hmm" toast (§9). `autoCommand(auto, P, dt)` holds the body of `runAuto` and returns `{ auto: Auto \| null; cmd; then? }`. The engine calls `then` when the autopilot finishes. |
| `physics.ts` `input` | 652–660 `function input()` | `readInput(keys: Set<string>, pad: Set<string>, auto: Auto \| null)`, same logic. |
| `camera.ts` | 835–846 `function measure()` … `function camTarget()` | `measureScale(rectW, rectH)` returns `{ S, viewW, viewH }`. `camTarget(P, L, S, viewW, viewH, jam)` is pure. The engine sets `--pp-s`. |
| `secrets.ts` | 513–514 (load) · 928–936 (save) · 1161–1168 (Konami) | `STORAGE_KEY = 'personal-secrets'` (verbatim). `pushKonami(buf: string[], key: string): { buf: string[]; hit: boolean }`. |

Required tests in `hall.test.ts`, one `it` each. Simulations run `step` at `dt = 1/60` and feed `readInput` from a fake `keys` set.

1. `prepareLevel(levelA())` makes 5 treads (`tread1…tread5`) with `y = 600 + i*80`, `x = 4650 + (i-1)*115`, `w = 115`. The foot is `5225`, and the chain ids are `loft, tread1…tread5, ground`.
2. `platAt(L, 3530, 600, 4)` is `loft`. `platAt(L, 100, 1080)` is `ground`. `climbAt(L, 2450, 900)` is the wall.
3. Holding ← from `(foot + 200, ground)` for 1.5 s visits every tread and ends on `loft`, with no frame in `air` or `climb`. (This ports stairs-test 1.)
4. Holding → from `(stair.x − 150, loft)` for 1.3 s ends on `ground`, visits every tread, and has no `air` or `climb` frames. (stairs-test 2)
5. Holding → from the car thing (`x = 4130`, ground) for 2 s stays on `ground` every frame and ends with `x > foot`. (stairs-test 3)
6. Holding ↓+← from the end of test 5 for 1.6 s stays on `ground` every frame and ends with `x < stair.x`. (stairs-test 4)
7. Holding ↓ for 0.5 s on `tread3` ends on `ground`. (stairs-test 5)
8. `route(hoops → tv)` uses stair `walk` edges only, with no `climbUp`. `route(tv → rocket)` uses stairs too. `route(rocket → car)` is `[]` (both on the ground). `route(hobbies → swing)` contains a `climbUp`. (stairs-test 6)
9. A full autopilot run (`planGoTo` + `autoCommand` + `step` until `auto === null`, capped at 30 s) from `start` to each of `education, hobbies, drums, tv, reader, swing, conspiracy, car, hoops, rocket` ends with `findNear` returning that id. (smoke-test "reach"; `findNear` is template 880–888, ported pure into `nav.ts` as `findNear(L, P, jam)`.)
10. Holding ↑ at the wall centre from `hobbies` for 1.6 s ends with `y === 600` and `st === 'ground'`. (smoke-test climb)
11. Space while on the ground sets `st = 'air'` with `vy = -1400`, and the hog lands back on the same platform.
12. `camTarget` clamps to `[0, W − viewW]` horizontally and `[0, H − viewH]` vertically. With `jam = true` it centres on the kit.
13. `pushKonami` reports `hit` only after the exact 10-key sequence (`arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a`), and the buffer keeps the last 10 keys.
14. `loadSecrets` returns an empty set when `localStorage.getItem` throws or holds invalid JSON. `saveSecrets` swallows a throw.
15. `planGoTo` to an unreachable platform returns `null`. Use a synthetic level with a platform 400 px above the ground and no climb or stairs.

## 6. CSS port (`-hall/personal.css`)

### 6.1 Generate (run from the repo root, exactly)

```sh
python3 -I - src/routes/_authed/personal/-hall/personal.css <<'PY'
import re, sys, pathlib
TPL = pathlib.Path('.scratch/personal/mockup.template.html').read_text().splitlines()
def idx(anchor):
    hits = [i for i, l in enumerate(TPL) if l.startswith(anchor)]
    if len(hits) != 1: sys.exit(f'anchor not unique/missing: {anchor!r} -> {hits}')
    return hits[0]
start = idx('.viewport { position: relative;')
end = idx('@media (prefers-reduced-motion: reduce)')
lines = [l for l in TPL[start:end] if not l.startswith('.rm ') and not l.startswith('/* reduced motion')]
css = '\n'.join(lines)
css = re.sub(r'(?<![\w-])\.(?=[a-zA-Z_])([\w-]+)', r'.pp-\1', css)
css = re.sub(r'(?m)^dialog', '.pp-dialog', css)
for k in ('glint', 'flick', 'rise', 'slot'):
    css = css.replace(f'@keyframes {k} ', f'@keyframes pp-{k} ').replace(f'animation: {k} ', f'animation: pp-{k} ')
for a, b in [('--img-', '--pp-img-'), ('var(--s,', 'var(--pp-s,'), ('--tail', '--pp-tail'), ('var(--d,', 'var(--pp-d,'),
             ('var(--hud-card)', 'var(--card)'), ('var(--hud-ink)', 'var(--foreground)'), ('var(--hud-border)', 'var(--border)'),
             ('var(--hud-muted)', 'var(--muted-foreground)'), ('var(--hud)', 'var(--background)'), ('var(--paper-ink)', 'var(--foreground)'),
             ('@container frame', '@container pp-frame'), ('@container tvd', '@container pp-tvd'), ('container: tvd /', 'container: pp-tvd /')]:
    css = css.replace(a, b)
HEAD = """/* /personal — Climbing hall. Verbatim port of .scratch/personal/mockup.template.html (variant A).
   Generated by the SPEC §6 script, then only the §6.3 edits. Do not hand-restyle. */
.pp-root { position: fixed; inset: 0; z-index: 0; display: flex; flex-direction: column; container: pp-frame / inline-size; background: var(--background); color: var(--foreground); font-family: var(--font-sans); font-weight: 500; overflow: hidden; -webkit-tap-highlight-color: transparent; view-transition-name: scene; }
.pp-root button, .pp-root select { font: inherit; color: inherit; }
"""
TAIL = """
@media (prefers-reduced-motion: reduce) { .pp-root *, .pp-root *::before, .pp-root *::after { animation: none !important; transition-duration: 0ms !important; } }
"""
out = pathlib.Path(sys.argv[1]); out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(HEAD + css + '\n' + TAIL)
print(f'wrote {out} ({len(lines)} source lines)')
PY
```

Expected output: `(165 source lines)`. The planner verified that the result uses only `var(--background|border|card|foreground|muted-foreground|notebook-bg|ph-*|font-*|radius-*|shadow-*|duration-*|ease-*|z-hud|z-popover)` and `--pp-*`, and that it has exactly 3 `oklch(` lines (`.pp-spot`, `.pp-tv-glow::after`, `.pp-dialog::backdrop`).

### 6.2 What the script did (for review, not for redoing)

- Dropped template 9–66: the token block (the app has the tokens), the globals, the `.dev` bar and `.frame`. `.pp-root` replaces `.frame` and `body`.
- Ported 68–233 with a `pp-` prefix on every class, `dialog`, keyframe, container name and private custom property.
- Mapped the mockup aliases to surface tokens: `--hud`→`--background`, `--hud-card`→`--card`, `--hud-ink`→`--foreground`, `--hud-border`→`--border`, `--hud-muted`→`--muted-foreground`, `--paper-ink`→`--foreground`. These are correct only because of the `data-surface` attributes required by §2 MUST 4.
- Dropped the `.rm` dev rule and scoped the reduced-motion rule to `.pp-root`.

### 6.3 Allowed hand edits after generation

None, apart from formatting by `vp fmt` if `vp check` requires it. If something looks wrong after the generation, stop and ask. Do not tweak it.

## 7. Components and behaviour

### 7.1 `PersonalHall.tsx`: static DOM contract

Port template **256–306** as JSX. Drop the `.dev` block (239–254) and replace `.frame`:

```tsx
<div class="pp-root" data-surface="hud" ref={rootRef /* also: scene.ref = el, §8.3 */}>
  <div class="pp-viewport" ref={vp} tabindex="0" aria-label={HUD_COPY.viewportLabel}>
    <div class="pp-world" ref={world} />
    <div class="pp-pop" data-surface="scenery" ref={pop} role="status" aria-live="polite">
      <h2><span ref={popT} /><span class="pp-secret" ref={popS} /></h2>
      <p ref={popD} />
      <footer><button class="pp-keycap" ref={popK} type="button">E</button><span ref={popC} /></footer>
    </div>
    <div class="pp-toast" data-surface="scenery" ref={toast} role="status" aria-live="polite"><b ref={toastT} /><span ref={toastD} /></div>
    <div class="pp-pad" ref={pad} aria-hidden="true">
      <div><button class="pp-keycap" data-k="left">◀</button><button class="pp-keycap" data-k="right">▶</button></div>
      <div><button class="pp-keycap" data-k="down">▼</button><button class="pp-keycap" data-k="up">▲</button><button class="pp-keycap" data-k="e">E</button></div>
    </div>
  </div>
  <div class="pp-hud">
    <div class="pp-hints">{/* template 271, verbatim markup with <kbd> */}</div>
    <div class="pp-jam-hint">{HUD_COPY.jamHint}</div>
    <span class="pp-sp" />
    <div class="pp-secrets" ref={secrets} title={HUD_COPY.secretsTitle}><i /><span ref={secN}>0/7</span></div>
    <select ref={goto} aria-label={HUD_COPY.walkTo} />
  </div>
  {/* <dialog id="note"> → template 279–284; <dialog id="tvd"> → template 286–306 */}
  {/* Each <dialog> gets class="pp-dialog" data-surface="paper"; inner classes get pp-; ids become refs */}
</div>
```

- Every `id` in the mockup becomes a Solid `ref`, collected into a `HallRefs` object that is passed to the engine. Keep `aria-labelledby` working by generating ids with `createUniqueId()` for `noteT` / `tvT`.
- Every class in the skeleton and in the engine's generated DOM gets the `pp-` prefix: `sheet, eyebrow, keycap, slots, tvsheet, tvwrap, tvset, screen, slotflash, tvctl, tapes`, and so on.
- `onMount`: `createHallEngine(refs, { onExit: exitToMain })`, then `vp.focus({ preventScroll: true })`. `onCleanup`: `engine.destroy()`.

### 7.2 `engine.ts`: build and loop

`createHallEngine(refs, { onExit })` returns `{ destroy(), pause() }`.

1. **Assets → CSS vars:** for each key in `HALL_ASSETS`, `refs.root.style.setProperty('--pp-img-' + key, `url(${src})`)`. This replaces template 312.
2. **Build:** template **532–595** `function build(v)` with v fixed to A: `L = prepareLevel(levelA())` and `graph = buildGraph(L)`. Port `el()` / `px()` (527–530). Each class string passed to `el()` is prefixed, e.g. `'plat ' + p.look` → `'pp-plat pp-' + p.look` and `'prop ' + (pr.z || '')` → `'pp-prop' + (pr.z ? ' pp-' + pr.z : '')`. `buildStair` (597–610), `DRUMS` + `buildKit` (613–640, SVG markup verbatim, the `.pc` / `.cap` classes prefixed, `data-d` / `data-cap` unchanged).
   - **Prop placement (the only allowed change to the build):** the mockup waits for image load (574–575). Instead, set `top = pr.b - asset.height * (pr.w / asset.width)` immediately from `HALL_ASSETS` sizes.
   - Images use `HALL_ASSETS[k].src`, `alt=""`, `draggable=false`. Notebook slot images do the same.
3. **Sprites:** replace `loadSprites` (518–522) with `spriteInfo[k] = { n: Math.round(width / height) }` from `HALL_ASSETS`. Load one `Image` of `idle` for the Bloopers canvas (`drawBloopers` uses `spriteInfo.idle.img`).
4. **Loop:** template **1241–1246** `frame()`: `runAuto` (via `autoCommand`) → `step` → `render` → `updatePop`. Port `render` (850–875) and `updatePop` (889–914) verbatim, with the class names prefixed (`near`→`pp-near`, `show`→`pp-show`, `near-tv`→`pp-near-tv`, `flip`→`pp-flip`). Keep the RAF id, and `destroy()` cancels it. `pause()` stops input handling and the loop (used during exit).
5. **Resize:** `new ResizeObserver(measure).observe(vp)` (1239). Disconnect it in `destroy`.
6. **Start:** `placePlayer(P, L, L.start.x, L.start.y)` and then `snapCam()`. `updateSecrets()`, `fillGoto()`.
7. **DEV hook:** `if (import.meta.env.DEV) window.__personal = { … }` with the same shape as template 1257, so §10 parity scripts can drive it. Delete it in `destroy`. Type it with a local `declare global`.

### 7.3 Input (template 1161–1206)

- Bind `keydown`, `keyup` and `blur` on `window` with `AbortController`. `destroy` aborts them.
- Guard replacing 1164–1165: return early if `refs.root.querySelector('dialog[open]')`, or if `e.target` is in `input, textarea, select, [contenteditable]` (covers the app's chat), or if the engine is paused.
- Everything else is verbatim: Konami via `pushKonami`, jam keys, arrows `preventDefault`, `E`/`Enter` activate, movement keys cancel `auto`.
- Pad `pointerdown` (1184–1191), verbatim. `down` → `pp-down`.
- Viewport `pointerdown` (1193–1206), verbatim. The closest-selectors become `.pp-pop, .pp-pad, .pp-toast` / `[data-d]` / `.pp-kit` / `[data-hit]`.
- `popK` click (1182). `goto` change (1216–1219). `fillGoto` (1211–1215).

### 7.4 Proximity, popover, toast

Template 880–914 and 943–948, verbatim. The toast timeout is 3400 ms. `findNear` comes from `nav.ts`.

### 7.5 Actions and secrets (template 919–981)

- `activate(id)` is verbatim, **except** `door`, which calls `opts.onExit()` instead of the toast. The toast copy "In the app this pill leaves for /main." must not appear anywhere.
- `found`, `updateSecrets` (scale flash 360 ms `cubic-bezier(0.23, 1, 0.32, 1)`, skipped when `rm`), and `EGG.*` are verbatim, with prefixed classes (`found`→`pp-found`, `got`→`pp-got`). The hoops ball inline style stays as it is (it uses `var(--ph-warm-red)`).
- `onClimbStart` (1220) is verbatim and toasts once per mount.

### 7.6 Notebook dialog (template 984–995)

Verbatim. `showModal()`. Slot markup is `<section class="pp-slot" data-surface="paper"><img …/><h3>…</h3><p class="pp-ph">…</p></section>`. Build it with DOM APIs and `textContent` rather than `innerHTML` interpolation; the strings are the same. Close on `[data-close]` click, on a backdrop click (`e.target === dialog`), and on native Esc. On `close`, run `keys.clear()` and `vp.focus({ preventScroll: true })`, and for the TV dialog also `tvStop()`.

### 7.7 Drums jam (template 1021–1039)

Verbatim: `startJam`, `stopJam`, `hit`. `jamming` goes on `refs.root` (`pp-jamming`), and `jam` goes on the world (`pp-jam`). The Encore toast fires at the 24th hit within a 1500 ms gap.

### 7.8 TV (template 1044–1156)

`tvScreen.ts` gets `TAPES` metadata (in `copy.ts`: `t`, `s`, `beat`), `TAPE_DRAW = [drawLive, drawStudio, drawDrumCam, drawRehearsal, drawBloopers]`, `C`, `beat`, `label`, `drawTV`, the `tv` state and `tvLoop`. All of it is verbatim, including the 120 bpm groove, the static noise and the `SP 0:00:00` counter. `insertTape` keeps the 420 ms fly-tape animation (`.pp-flytape` appended to the TV dialog) and skips it when `rm`. Tape list markup: `<li><button class="pp-tape" type="button" data-tape={i}><img alt=""/><span><b/><small/></span><span class="pp-keycap">{i+1}</span></button></li>`. Keys inside the TV dialog: `1–5`, `p`, `x`, `f`, `m`. Fullscreen uses `requestFullscreen` with the `webkitRequestFullscreen` fallback.

### 7.9 Exit (door) `exitToMain()` in `PersonalHall.tsx`

This mirrors `useSceneChange` minus the marker animations, since this scene has no app marker or app player. Order is exact:

```ts
let leaving = false
async function exitToMain() {
  if (leaving) return
  leaving = true
  engine.pause()
  gameState.initiateSceneChange('main')
  void setScene.mutate({ scene: 'main', x: SCENE.personal.playerInitialX }) // same lastKnownX rule as useSceneChange (goTo === 'main')
  const transition = document.startViewTransition({
    types: ['slide-top'],
    update: async () => {
      await navigate({ to: '/main' })
      gameState.update('main')
    },
  })
  try {
    await transition.finished
  } catch (e) {
    console.error('VT Error', e)
  } finally {
    gameState.sceneChangeSettled()
  }
}
```

Get `setScene` from `useSingleFlightMutation(api.gameState.setScene)`, `navigate` from `useNavigate()`, and `gameState` from `useGlobalState()`. `.pp-root` carries `view-transition-name: scene`, so the existing `slide-top` CSS in `src/styles/view-transitions.css` animates it.

### 7.10 Audio (template 1000–1016)

Verbatim, in `audio.ts`. The context is created lazily on the first `sfx` or `startJam`. `destroy()` closes the context if one was created.

## 8. Integration points (keep minimal)

### 8.1 `src/routes/_authed/personal/index.tsx`

```tsx
import { preloadAssets } from '@/lib/utils'
import { createFileRoute } from '@tanstack/solid-router'
import { PersonalHall } from './-hall/PersonalHall'

export const Route = createFileRoute('/_authed/personal/')({
  staticData: { scene: 'personal' },
  loader: ({ route }) => ({ links: preloadAssets(route.id) }),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component: PersonalHall,
})
```

There is no `Scene.Root`, no `Scene.Background` and no `bg_pattern.png` here.

### 8.2 Delete `src/routes/_authed/personal/-scenery.tsx`

Its stations content is superseded by `COPY` (§9). After deleting it, `rg -n "personal/-scenery" src` must return nothing.

### 8.3 App engine coexistence (inside `PersonalHall.tsx` only)

1. `const { player, scene, gameState } = useGlobalState()`.
2. In the root `ref`, set `scene.ref = el`. `useGameLoop` writes `--scene-tx` to `scene.ref` every unpaused frame and throws if it is null. Pointing it at `.pp-root` keeps it harmless.
3. Lock the app player while mounted: `onMount(() => player.setLocked(true))`. Also add `createEffect(on(player.isLocked, (l) => { if (!l && !leaving) player.setLocked(true) }))`. `animations.exitMarker` unlocks the player about 1.3 s after arriving from `/main`, and this re-locks it. `onCleanup(() => player.setLocked(false))`.
4. Do not render `Scene.Players`, `Player.Me` or `Player.Other`. The hall is single-player.
5. The `ActionBar` (fixed, top, `z-1`) and `DebugPanel` (DEV) stay above `.pp-root` (`z-index: 0`) unchanged.

## 9. Copy deck (verbatim)

- **From the template, copy exactly; do not retype:** `COPY` (318–349), `SECRET_IDS` (350), `TITLE` (372), the `levelA` `labels` (381), the `TAPES` `t` / `s` (1044–1050), and every canvas string in 1102–1150 (`[BAND VIDEO — EMBED HERE]`, `[TRACK TITLE]`, `[artist · credits · year]`, `[AUDIO EMBED HERE]`, `[DRUM FOOTAGE — EMBED HERE]`, `REC`, `[REHEARSAL CLIP — EMBED HERE]`, `[BLOOPER REEL — EMBED HERE]`, `VIDEO 1`, `NO TAPE — PICK ONE FROM THE SHELF`, `PLAY ▶`, `PAUSE ❚❚`, `SP 0:`). Keep the kick-drum SVG text `[BAND` / `NAME]`.
- **`HUD_COPY` in `copy.ts`:**
  - `viewportLabel`: `Personal scene. Use arrow keys to walk, Space to jump, Up to climb, E to interact.`
  - `hints` (markup from 271): `<kbd>←</kbd><kbd>→</kbd> walk <kbd>↑</kbd> climb <kbd>Space</kbd> jump <kbd>↓</kbd>+walk stay on floor <kbd>E</kbd> interact · or click anywhere`
  - `jamHint`: `Jam mode · keys on the drums · Esc to stand up`
  - `secretsTitle`: `Secrets found`
  - `walkTo`: `Walk to` (select aria-label). The first option is `Walk to…`.
- **Pop:** `???` (unfound secret title), and `secret` / `found` (badge).
- **Scenery tags:** `Climb ↑` (wall tag) and `↖ Loft` (stair tag). The pill is `← ` + `Go back`.
- **Toasts:**
  - `Hmm` / `No way up there from here.`
  - `On belay!` / `Hold ↑ to climb, ↓ to come down, Space to let go.`
  - `Encore!` / `Twenty-four hits without stopping. The neighbours have been notified.`
  - `Dyno mode` / `Rawr. Press the code again to change back.`
  - `Hog mode` / `Back to spines.`
  - The secret toasts come from `COPY[id].found`.
- **Notebook:** close aria-label `Close notebook`, keycap `Esc`.
- **TV:**
  - Eyebrow `Band, music & drums`, title `The tape shelf`, close aria-label `Close tapes`.
  - Controls: `P` `Play / pause` (aria `Play or pause`), `X` `Eject` (aria `Eject`), `F` `Fullscreen` (aria `Fullscreen`), `M` `Sound on` / `Sound off` (aria `Sound`).
  - Canvas aria-label `Placeholder footage`. TV image alt `Retro PostHog TV with a VCR slot`.
- **Pad glyphs:** `◀ ▶ ▼ ▲ E`.

## 10. Done = all green

1. Gates:
   - `vp install`, then `vp check`, `vp test` and `vp build` all pass. No new `vp check` issues in the new files.
   - `vp run verify:ds` passes.
2. Forbidden-pattern greps (run from the repo root). Each must print nothing unless noted:
   ```sh
   rg -n "transition:\s*all" src/routes/_authed/personal
   rg -n -i "levelB|levelC|Tour strip|Backstage|setVariant|setWidth|frame-w|data-v=|data-w=|Mockup controls|replaceState|URLSearchParams" src/routes/_authed/personal
   rg -n "In the app this pill leaves" src
   rg -n "class=\"[^\"]*\b(flex|grid|p-|m-|text-|bg-|border-|size-|absolute|relative)" src/routes/_authed/personal/-hall
   rg -n "Portal|@/components/ui/|@/components/game-ui/" src/routes/_authed/personal
   rg -n --pcre2 "classList\.(add|remove|toggle)\('(?!pp-)" src/routes/_authed/personal
   rg -n --pcre2 "el\('[a-z]+', '(?!pp-|')" src/routes/_authed/personal/-hall/engine.ts
   rg -n "console\.log" src/routes/_authed/personal
   rg -n "personal/-scenery" src
   rg -c "oklch\(" src/routes/_authed/personal/-hall/personal.css      # must print 3
   rg -l "localStorage" src/routes/_authed/personal                    # must print only -hall/secrets.ts
   ```
3. User changes are untouched: `git diff --stat -- AGENTS.md src/routes/_authed/route.tsx src/routes/_authed/-components/interactive-layer/Popover.layer.tsx` matches the stat before you started (4 / 2 / 4 lines changed). `git status --short` shows no change under `src/` outside `src/routes/_authed/personal/` and `src/routeAssets.gen.ts`.
4. Visual parity: dev server on `http://localhost:3000/personal`, using the T3 preview browser (the user's session is signed in). Compare side by side with `mockup.html?v=A` at 1440×900 and 390×844, using `window.__personal` to place the hog. The states are: start, at `tv`, on `tread3`, at the top of the wall, notebook open, jam mode, TV dialog with tape 1 playing, and all 7 secrets found. Report the measured computed styles of `.pp-pop` (width, border, radius, shadow), `.pp-hud` (height, font-size), `.pp-keycap` in the pad (size), `.pp-sheet` (width, padding), and `--pp-s` at both sizes. Note one known difference: the app `ActionBar` overlays the top-left of the viewport. That is expected, so do not move anything for it.
5. Zero console errors from the new code, including entering from `/main` and leaving through the door.
6. Manual checklist:
   1. From `/main`, the "Personal" marker → `/personal` slides in and the hall shows with the hog at the start. Arrow keys move only the hall hog: the app hog does not move, and no Convex `setIsWalking` / `setDirection` calls fire. Also check this after ~2 s, past `exitMarker`.
   2. Holding ← from the floor right of the stairs walks up to the loft without hopping. → walks down. ↓+← passes under. ↓ on a tread drops to the floor.
   3. Clicking the TV from the floor routes over the stairs, not the ladder or wall. Clicking `swing` from `hobbies` uses the wall.
   4. ↑ at the wall climbs, and the "On belay!" toast shows once. Space lets go.
   5. E at Education / Hobbies opens the notebook. Esc, the Esc keycap and a backdrop click each close it, and focus returns to the scene.
   6. E at the drums enters jam: the HUD shows the jam hint, the pad hides, and F D S A J K L play with cap press feedback. A click on the kit plays a drum. A click elsewhere or Esc stands up.
   7. E at the TV opens the tape shelf. `1`–`5` insert with the fly-in, and P / X / F / M work. Closing it stops the RAF and the sound.
   8. Each secret prop: the first interaction shows `???` → its toast and the counter `n/7` flashes. Once found, it appears in "Walk to…" and its glint is gone. After a reload, found secrets persist.
   9. Konami toggles the dyno skin with its toast and counts as a secret.
   10. At 390 wide: the pad shows, the hints hide, tapes scroll horizontally, there is no page horizontal scroll, and the pad ▲ climbs and jumps.
   11. Typing in the app chat does not move the hog or trigger E or Konami.
   12. "← Go back" (pill click when near, or E at the door) slides to `/main`. The app hog is controllable there (unlocked), and `/personal` → `/main` → `/personal` works repeatedly.
   13. Reduced motion (OS setting): no camera easing, no glints, no egg animations, no fly-tape, and an instant popover. Gameplay still works.

## 11. Stop conditions

- Stop and ask on anything visual or design-related that the spec and mockup don't answer.
- Stop and ask if:
  - an asset source in §3.1 is missing;
  - the §6.1 script fails or its output differs from §6.1's expectations;
  - `assets['/_authed/personal/']` does not appear after `vp dev` / `vp build` regenerates `routeAssets.gen.ts`;
  - locking the app player (§8.3) leaves Convex writes or app hotkeys active;
  - the exit (§7.9) needs any change to engine files.
- Settle mechanical, non-visual gaps by copying the mockup's behaviour, and list each one under **Assumptions** in your report.
- Report: gate results (with output), grep results, parity measurements, the checklist pass/fail list, Assumptions, and open questions.

## Resolved questions

- **Engine choice (planner, v1).** The hall keeps the mockup's own 2D engine. The app engine is 1D (x only, no y, no platforms) and cannot express the approved stairs, wall, loft or jumps. The app player is locked and not rendered on `/personal`.
- **Player skin (planner, v1).** The hall uses the default hog skin, with Konami toggling dyno, exactly as approved in the mockup. It does not mirror the wardrobe skin or hat.
- **Persistence (planner, v1).** Secrets use `localStorage['personal-secrets']` as in the mockup. There is no Convex.
- **Placeholders (user-approved).** All `[Author copy]` / `[BAND NAME]` / tape `[…]` / canvas `[… EMBED HERE]` strings ship as they are.

## Approved amendment v1.1

This supersedes §6.1 and §6.3 only for mechanical CSS parity in the hall. Prefix every class in compound selectors, restore native dialog centering after the app reset, and lower the scoped button rule’s specificity so the door keeps its intended ink and font. Run this after §6.1, before formatting.

```sh
python3 -I - <<'PY'
from pathlib import Path
import re
path = Path('src/routes/_authed/personal/-hall/personal.css')
css = re.sub(r'(?<=[\w-])\.(?=[a-zA-Z_])', '.pp-', path.read_text())
css = css.replace('.pp-root button, .pp-root select', ':where(.pp-root) button, :where(.pp-root) select')
css = css.replace('.pp-dialog {', '.pp-dialog { margin: auto;')
path.write_text(css)
PY
vp fmt src/routes/_authed/personal/-hall/personal.css
```

For §5, long routes may split internally into legs under the timeout. Preserve single-click navigation, manual cancellation and arrival. Test Hoops and Rocket directly from spawn. Verify computed styles, centered dialogs and a visible working exit in the component fixture.

