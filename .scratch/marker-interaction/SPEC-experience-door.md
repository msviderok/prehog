# Experience door: the shop is the prompt

> Approved mockup is the visual source of truth. Implement exactly what is specified below; do not invent new styles or expand scope.

## Visual Reference
- Mockup: `.scratch/marker-interaction/door-mockup.html` (source: `door-mockup.template.html`). Port its geometry, colours, copy and timings.
- Stills: `.scratch/marker-interaction/verification/door-mockup-approved.png` (idle, then active).
- User approved: 2026-12-22.
- **Overridden:** the mockup's dashed ring is only a stand-in. The game's real marker stays exactly as it is.

## Scope & Files

**May edit**
- `src/routes/_authed/main/-scenery.tsx`: only the `experience` encounter and the `intro` and `sign` behaviours.
- `src/routes/_authed/-components/encounter-ui/`: new `ExperienceDoor.tsx` and its CSS; removal of the unused `cx1` sign from `signKit.ts`, `signKit.test.ts`, `MarqueeSign.tsx` and `encounter-ui.css`.
- `src/routes/_authed/tour/-scenery.tsx`: only the paragraph in `Introduction`.

**Do not touch**
- The marker: `InteractiveNode.marker.tsx`, `Markers.layer.tsx`, its styles and its sparkles.
- The other encounters and signs, the camera, `convex/**`, `scripts/layout-seed/**`, `*.gen.json`, and every PNG.
- The working tree has uncommitted user changes, including in `-scenery.tsx`, `MarqueeSign.tsx` and `encounter-ui.css`. Work on top of them. Never stash, checkout, reset or clean. Do not commit.

**Placement**
- Render one overlay as `parts` of the `intro` behaviour (the shop, `intro.png`, 900×580). Mockup scene coordinates map to image pixels at scale 1: `x = mockX - 67`, `y = mockY + 1`. This was fitted against the art.
- The overlay must stay locked to the art at every viewport size, so size it relative to the asset box, not in fixed screen pixels.
- `sign` keeps its layout element and hidden bitmap, but no longer renders a sign. The arrow has to line up with the door, so the sign now belongs to the shop.
- Do not alter the look of the shop art while idle. The only idle addition is the new sign.

**Behaviour**
- Idle: the sign reads "Experience" only (no subtitle), with bulbs off. The door is closed and there is no lettering.
- Active (the existing `active` prop): the bulbs run along the arrow, the door swings open onto plain light, light falls on the pavement, and "E to see where I've worked" wipes in on the window's shaded strip.
- The pavement light must sit behind the marker and the player. If scene layering prevents that without touching files outside this scope, leave the light out and report it.
- Leaving reverses it with the mockup's faster exit timings. Use transitions, so it can be interrupted.
- `prefers-reduced-motion: reduce`: go straight to the final state.
- Entering: the first `E` always enters `tour`, even while things are still animating. Clicking or tapping the doorway or the lettering does the same. Reuse the existing action path (`useChoiceAction` / `KeycapButton.Keycap` semantics: disabled rules, sound, `goTo: 'tour'`). It must fire once per press.
- The overlay renders outside `InteractiveNodeContext` and `EncounterUiContext`. Resolve the `experience` node and provide what the action needs; don't duplicate the scene-change logic.
- On touch input the keycap reads "Tap" instead of "E". Follow the codebase's existing way of detecting touch.
- The control needs an accessible name ("See where I've worked"), a visible focus ring, and must not be focusable while inactive.
- `experience` encounter: remove `Talk`, `Term` and the choices. Keep `Preload.Route` and `Marker.Root`. The dialogue box must no longer appear there.

**Tour intro copy** (keep the rest of the paragraph unchanged)
> Welcome to the walkthrour (walkthrough + tour, get it?). Feel free to roam around to check out my evolution from being a PHP dev working to whatever I am today.

**Style limits**
- Illustration colours are scoped custom properties in the encounter CSS, not global tokens. Fonts: Grandstander only.
- No blur glows and no `transition-all`.

## Verify
```bash
pnpm exec tsc --noEmit
vp check
vp test run src/routes/_authed/-components/encounter-ui
pnpm verify:ds
```
If a gate already fails without your changes, say which and show that your files are not the cause.

Then use the running dev server at `http://localhost:3000/main` (never start another one) and save screenshots as `.scratch/marker-interaction/verification/door-game-*.png`:
1. Idle, mid-opening and active on desktop. Compare with the mockup stills.
2. `E` pressed right after stepping on the marker enters the tour. Clicking the lettering and clicking the doorway each enter too.
3. Stepping off mid-animation closes cleanly.
4. The marker looks the same as before.
5. Reduced motion.
6. 390px wide: is all of the lettering visible with the game's current camera? If not, report it with a screenshot. Do not change the camera.
7. The tour intro text.

If you cannot reach the page (for example, sign-in), say so plainly and list which checks were not done.

Final report: files changed, gate output, screenshot paths, deviations, open questions.
