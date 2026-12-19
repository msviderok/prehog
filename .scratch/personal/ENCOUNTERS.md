# Personal route: encounter catalogue

Status: needs-triage
Area: scene

This lists everything the climbing-hall version of `/personal` had (commit `4ca76a7`), so it can be rebuilt after the route is cleared. The route is being cleared for the single-perspective Scene geometry work (architecture review, 2026-12-16). Source of truth while it still exists: `src/routes/_authed/personal/-hall/*` (`copy.ts`, `level.ts`, `engine.ts`, `tvScreen.ts`, `audio.ts`, `secrets.ts`). The original spec and mockup are in this folder (`SPEC.md`, `mockup.html`).

To recover any file later, use `git show 4ca76a7:src/routes/_authed/personal/-hall/<file>`.

## Things you activate (walk up, then press E / Enter, or click)

| id | Encounter | Effect | Assets |
|---|---|---|---|
| `door` | Pill "← Go back" | Leaves for the main scene | none |
| `education` | Notebook "Education & roots" | Paper dialog with 3 slots: University, Self-taught path, Languages & location (`[Author copy]` prompts) | teacher, scientist, bookhead (+ tour `evolution.png` backdrop) |
| `hobbies` | Notebook "Hobbies & off-screen" ("Psst: hold ↑ at the wall.") | Paper dialog with 3 slots: Hobby 1, Hobby 2, Hobby 3 (optional) | belayer, car, reader |
| `drums` | Drum kit "Sit down & play" | **Drum jam** mini-mode (below) | inline SVG kit, kick drum head reads "[BAND / NAME]" |
| `tv` | "Band tapes" | **Tape shelf** TV dialog (below). The TV screen glow flickers when you're near it | tv, tape0–4 |

## Secrets (7; found ones are saved in `localStorage["personal-secrets"]`, HUD shows `n/7`)

An unfound secret shows "???" in its popover and has a faint glint star above it. Finding one adds it to the "Walk to…" list. Every activation shows a toast.

| id | Popover | Toast | Sound | Animation |
|---|---|---|---|---|
| `reader` (on the shelf) | Reading nook / Peek | "[Author copy] What you are reading right now…" | blip 660Hz | none |
| `swing` (loft) | Off the clock / Swing | "Wheee" + how you switch off after work | none | swings ±3°, 2.4s |
| `conspiracy` (loft) | The rabbit hole / Investigate | niche topic you could talk about for an hour | blip 220Hz | none |
| `car` (ground) | Road trips / Honk | "Beep beep" + favourite road trip | double square-wave honk | hops, drives off screen, comes back round, 3.2s |
| `hoops` (ground) | Desk hoops / Shoot | "Swish!" + a sport | 523Hz then 784Hz | a red ball arcs into the hoop, 1.1s |
| `rocket` (ground) | Launch pad / Launch ("Do not press the button.") | "Liftoff" + side project | lowpass noise rumble | shakes, launches, returns, 4.2s |
| `konami` | key sequence ↑↑↓↓←→←→BA | "Dyno mode" / "Hog mode" | none | swaps the player skin to `skin_dyno_*` |

## Mini-modes

- **Drum jam:** the camera centres on the kit, the hog sits and bobs to each hit, physics freezes. Keys A crash, S hihat, D snare, F kick, J tom1, K tom2, L floor tom (or click a drum). Each drum has its own synth voice. Crash and hihat wobble; the rest pulse. 24 hits with less than 1.5s between them shows the toast "Encore! … The neighbours have been notified." Esc or clicking outside the kit stands you up.
- **Tape shelf (TV):** 5 tapes (keys 1–5 or click). Inserting one plays a fly-into-the-slot animation, static noise, then a canvas placeholder show:
  1. Band video: spotlights, silhouettes, crowd
  2. Track: animated waveform
  3. Drum cam: pulsing drum heads
  4. Rehearsal tape: shaky cam, REC indicator
  5. Bloopers: the hog bounces DVD-logo style

  Tapes 1 and 3 play a 120bpm groove. Other keys: P play/pause, X eject, F fullscreen, M mute. The screen has a VHS overlay (scanlines, tracking band, "PLAY ▶", "SP 0:MM:SS" counter, blue "NO TAPE" idle screen). Every embed is still a placeholder, e.g. "[BAND VIDEO — EMBED HERE]".

## Small encounters

- **Belayer cheer:** the first climb of each visit shows the toast "On belay!" with instructions for ↑, ↓ and Space.
- **Unreachable autopilot target:** shows the toast "Hmm / No way up there from here."
- **"Walk to…" HUD select plus click-to-walk:** autopilot walks there across platforms, climbs, stairs and jumps.

## Level features (these depend on the climbing physics and won't survive the move to one floor perspective)

The level has a ground floor, a shelf, a loft, and a riser that is the drum stage. A 6-step staircase down from the loft can be walked under. There is a climbing wall (`holds.webp`) and a ladder. Set dressing: posts, spotlights, amps. Zone labels: "Education & roots", "Hobbies", "Music & band", "Off the clock". Title: "About me / The bits that don't fit on a CV. Roam around — a few things are hiding."

Decorative props: evolution backdrop, teacher, scientist, bookhead, belayer, roper, popcorn, cactus.

## Dependencies the clear will touch

- Convex `hallPublishing` / `hallUpload` (live floor material, plus draft, publish and rollback). The tables `hall_drafts`, `hall_uploads`, `hall_revisions` and `hall_live` are pinned to `scene: 'personal'`.
- `engine-bridge/*` (`session.ts`, `floor.ts`, `live-floor.ts`, `bundled-floor.ts`): the engine's floor-material editor targets `.pp-floor` in this hall.
- `main/-scenery.tsx:229-234` "Explore" pill into `personal`.

## Even older version (before `4ca76a7`, shared scene system)

Three markers, each opening a notebook dialog: Education & Roots (x28), Hobbies & Off-Screen (x54), Band, Music & Drums (x80; slots for band videos, tracks, drum footage). Plus a "Go back" door at x5 and the title "About Me".
