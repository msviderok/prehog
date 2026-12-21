# Encounter UI verification

## Files

- Added `encounter-ui/` under `src/routes/_authed/-components/` with Choice, EncounterUi.layer, Helper, Hint, MarqueeSign, Talk, Term, encounter CSS, session preferences and sign generators. Added `encounterPrefs.test.ts` and `signKit.test.ts` in the same directory.
- Added `helper_placard.png`, `helper_teacher.jpg` and `helper_painter.png` to `main/-assets/`. Each file matched its mockup source byte for byte.
- Updated `src/global.d.ts`, `Scene.tsx`, and the interactive-layer marker, root, context and exports. Updated `assets.plugin.ts` to keep helper illustrations out of the scene asset catalog and footprint data. Wired encounters in `main/-scenery.tsx` and return doors in `tour/-scenery.tsx`, `pet/-scenery.tsx` and `personal/index.tsx`.
- Set the application and café overlay tops to 1% to keep the sign art above the door and inside the viewport. Disabled the Experience building's outline and tightened typewriter key handling, and moved the existing keyframe definitions to the stylesheet top level so Chromium runs the animations.

## Commands

| Command | Result |
|---|---|
| `vp check` | Exit 1 with formatting differences in 66 files. The run with `--continue-on-error` also reported 13 workspace lint errors and 399 warnings. |
| Scoped `vp check` | Exit 0 with 49 warnings, primarily mockup CSS class names reported as unknown Tailwind utilities. The scope excludes the shared Scene and tour files with unrelated edits. |
| `pnpm exec tsc --noEmit` | Exit 0. |
| `vp test` | 282 tests passed. Exit 1 because Vitest collected eight existing `node:test` files as empty suites. |
| `vp test` excluding those eight files | 28 suites and 282 tests passed, including both encounter suites and their nine tests. |
| `node --test engine-bridge/*.test.mjs engine/src/*.test.mjs engine/src/logic/*.test.mjs` | 64 tests passed. |
| `pnpm verify:ds` | All six checks passed. |
| SPEC forbidden-pattern searches | No matches. |
| `git diff --check` | Exit 0. |

## Scene art

The tracked art diff lists pre-existing edits to `convex/layoutPublishingFields.ts`, eight skin PNGs and `scene-geometry/footprints.gen.json`. The encounter implementation added the three helper images and left those files alone.

The inherited 3072×1920 idle pair differed at 612,750 pixels, with visible differences around the sign, player, marker particles and some building edges. Pixel-for-pixel parity outside the sign area remains unverified.

## Browser on port 3000

| Check | Evidence |
|---|---|
| Idle comparison | `01-before-idle.png`, `02-after-idle-initial.png`, `10-idle-current.png`, `28-application-idle-final.png`, `36-idle-wardrobe-framing.png` |
| Sign animation | `35-experience-sign-hold.png`, `37-wardrobe-motion.png`. Chromium reported the tilt and bulb chase at entry, the flash during entry and only the sparkle loop after the sign settled. |
| Talk portraits and typewriter | `35-experience-sign-hold.png`, `11-experience-note.png`, `04-application-typewriter-skipped.png`, `13-cafe.png`, `32-application-repeat.png`, `22-dj-first-e-completes.png` |
| E actions | `33-experience-e-action.png`, `34-tour-door-hint.png`, `29-application-e-action.png`, `14-cafe-e-action.png`, `14-personal-door-hint.png`, `38-pet-door-hint.png`, `21-drawboard-e-action.png`, `23-dj-second-e-action.png`, `30-wardrobe2-e-action.png` |
| Hidden Shift+E | `08-wardrobe-dramatic.png`, `31-wardrobe2-dramatic.png` |
| Q flip and reload | `15-wardrobe-flip.png`, `16-second-wardrobe-after-reload.png`. Both signs flipped and the second wardrobe retained the closet face after reload. |
| Esc, last door and fresh tab | `17-tips-off.png`, `18-last-door-tips-off.png`, `19-new-tab-teacher.png`. A fresh tab showed the teacher again. |
| Marker swap and exit | `24-marker-swap.png`, `25-marker-exit.png`. The Talk DOM cleared 166ms after step-off. |
| 390px viewport | `26-mobile-talk-final.png`, `27-mobile-helper-final.png`. Talk measured 358px with 16px gutters, the portrait measured 96px, the helper scaled to 0.7 and document width stayed at 390px. |
| Reduced motion | `39-reduced-motion-talk.png`, `40-reduced-motion-helper.png`. In the signed-in preview, a temporary page override supplied the reduced preference to JavaScript and enabled the encounter stylesheet’s reduced-motion rule. The café Talk rendered complete with zero typewriter spans and a 0s transition. The painter balloon appeared at opacity 1, and the café, Drawboard, Application and both Wardrobe signs showed lit bulbs at opacity 1 with animation disabled. Native DevTools emulation remains unverified. |

The Experience, application, café, DJ, drawing wall and wardrobe actions were exercised in the running app, along with the pet, personal and tour return doors. Every sign was observed active across the normal and reduced-motion passes. Idle framing screenshots cover selected signs.
