# 05: Render parity fixes (stacking, marker ring, popovers, Assets tab)

Status: resolved
Area: game rendering, engine
Blocked by: 04
Spec: `.scratch/scene-layout/fixes/SPEC.md`

The user reported these bugs on dev after ticket 04 (2026-12-16). The spec lists B1–B8, their root causes and the stacking model.

## Comments

### Ticket 05 paint-order comparison

The tables read from back to front. A row with multiple objects on one side applies to each overlapping pair across the two sides. Nonintersecting art is omitted. The references are HEAD `b169f18` and `shots/01/before`, with personal using `shots/03/after` per Clarification v2.

#### Main

| HEAD paint order | Ticket 05 paint order | Match |
| --- | --- | --- |
| Street background → storefronts, shop sign, hogs and tables | Full-scene backdrop first, then the individual assets | Match |
| Purple Wardrobe storefront → Experience storefront at their shared edge | `building_3` precedes `intro` in the backdrop | Match |
| Purple Wardrobe storefront → adjacent gold storefront and pet hog at the shared edges | `building_3` precedes `pet` and `application` | Match |
| Second purple Wardrobe storefront → PostHog and Drawboard storefronts at the shared edges | `building_5` precedes `application` and `building_1` | Match |
| Intro hog → blue storefront at the shared edge | `experience` precedes `intro` | Match |
| Blue storefront → its sign | `intro` precedes `sign` and both rise at the Experience Encounter | Match |
| Pet hog → PostHog storefront when idle, with highlighted pet hog in front when active | Idle backdrop order and active backdrop depth preserve both states | Match |
| Drawboard → Personal storefront, then right-hand hog and table props in slot order where they meet | `building_1 → personal → temp1_with_table → temp2` | Match |
| Other backdrop art → active highlighted asset and glow | Inactive backdrop depth → active backdrop depth | Match |
| Backdrop art → Player and Encounter marker, with back ring → Player → front ring | The Player is at z 1046.4 and the marker center is at z 1015.2. The prism reaches both sides of the Player plane | Match |
| World → popover content and dialog | Popover and dialog render outside the scene's preserve-3d subtree | Match |

#### Application

| HEAD paint order | Ticket 05 paint order | Match |
| --- | --- | --- |
| BG → town → upper scaffold row | Same backdrop order | Match |
| Upper scaffolds → vertical pillars → horizontal beams, in authored row order where they meet | Same backdrop order | Match |
| Pillars and beams → rear ladder and overlapping truck group | Same backdrop order | Match |
| Boxes → truck at intersecting phases, with wheels attached above truck art | Same backdrop order and truck children | Match |
| Truck → rear scaffold, and truck → foreground scaffolds and ladder at intersecting phases | Rear scaffold follows the truck in the backdrop. The foreground scaffolds and ladder use floor depth | Match |
| Town, upper scaffolds, pillars and beams → foreground ladder and scaffolds | The foreground scaffolds and ladder use floor depth | Match |
| Scaffold pair → front ladder across the scaffold opening | Scaffolds at z 626.4 and ladder at z 647.1 | Match |
| Do-Not-Cross hog and barrier → Player at spawn | Barrier art at z 688 and spawn Player at z 734.4 | Match |
| Noting hog and wheelbarrow → Player when the Player is closer, and Player → hog and wheelbarrow when the hog is closer | Noting hog and wheelbarrow share one sprite at z 853.55. Player depth crosses it | Match |
| Background and scenery → freestanding Pips where their visible pixels intersect | Pips share floor depth, with authored Y retained | Match at the captured phase. Other overlap states remain to verify |
| Standing below either front scaffold puts the Player in front. The manual checklist also requires walking behind each scaffold | At the far Floor edge, the Player and both scaffolds tie at z 626.4. The Player paints later. The allowed Floor provides no Player position with a lower z | **Blocked for the behind-scaffold check** |

#### Tour

| HEAD paint order | Ticket 05 paint order | Match |
| --- | --- | --- |
| Plaster → wood → dirt in the lower band | Same backdrop order | Match |
| Plaster and lower band → edge beams and evolution art where they intersect | Same backdrop order | Match |
| Background art → stage art, including overlapping evolution/stage bounds | Backdrop order places stages after the environment | Match |
| Earlier stage → later stage at any shared edge. The active stage rises above adjacent backdrop art | Layout stage order and active backdrop depth | Match |
| Stage art and shadows → period labels and Player, with ring polygons depth-interleaved near the Player | Attached shadows remain with their stage. Period labels and the Player paint above the backdrop, with ring and Player depth sharing the same world scale | Match |
| World → exhibition popovers and dialogs | Overlay content renders outside scene depth | Match |

#### Pet

| HEAD paint order | Ticket 05 paint order | Match |
| --- | --- | --- |
| Pattern → Player and exit marker | Backdrop pattern → floor-depth Player and marker | Match |
| Back ring → Player → front ring where the exit ring intersects a Player | Ring and Player share the floor depth scale | Match |

#### Personal

| Ticket 03 paint order | Ticket 05 paint order | Match |
| --- | --- | --- |
| Plain Floor → Go back Encounter and Players at spawn | Plain background → Go back Encounter and Players | Match |
| Go back ring and Player overlap at the authored foot line | The center of the ring and Player use the same authored foot Y. Front and back polygons fall on their respective sides | Match |
| Go back prompt appears above the Encounter | Prompt remains attached to the Encounter | Match |

### Gate blockers

- `vp check` flags 82 untouched files. Formatting passes on all touched source files.
- `npx tsc --noEmit -p .` encounters npm's package-manager guard. With the guard bypassed, and also with `pnpm exec tsc --noEmit -p .`, TypeScript reports `fmt.trailingComma` as `string` in the import used by `vite.config.ts:11`. Both configuration files are outside ticket ownership.
- `vp test` reports the same eight failing files and 151 passing tests in 16 passing files. Engine check, engine build, direct engine logic tests (39), and the Convex type check pass.

### Browser measurements

CSS viewport 1920 × 1080. Wardrobe rectangle stayed at Y 263 with width 420 and height 104 across all 30 frames. During the open frames, anchor X minus rectangle X was 209.5 px. The exit held the last rectangle at (684, 263, 420, 104) while opacity fell to 0.016 by frame 29.

| Frame | Anchor X | Rectangle X | State |
| --- | ---: | ---: | --- |
| 0 | 1010.5 | 801 | Open |
| 1 | 1010.5 | 801 | Open |
| 2 | 994.5 | 785 | Open |
| 3 | 977.5 | 768 | Open |
| 4 | 977.5 | 768 | Open |
| 5 | 951.5 | 742 | Open |
| 6 | 943.5 | 734 | Open |
| 7 | 926.5 | 717 | Open |
| 8 | 926.5 | 717 | Open |
| 9 | 909.5 | 700 | Open |
| 10 | 893.5 | 684 | Open |
| 11 | 893.5 | 684 | Open |
| 12 | 876.5 | 684 | Fading |
| 13 | 859.5 | 684 | Fading |
| 14 | 859.5 | 684 | Fading |
| 15 | 834.5 | 684 | Fading |
| 16 | 826.5 | 684 | Fading |
| 17 | 809.5 | 684 | Fading |
| 18 | 809.5 | 684 | Fading |
| 19 | 793.5 | 684 | Fading |
| 20 | 776.5 | 684 | Fading |
| 21 | 776.5 | 684 | Fading |
| 22 | 760.5 | 684 | Fading |
| 23 | 744.5 | 684 | Fading |
| 24 | 744.5 | 684 | Fading |
| 25 | 726.5 | 684 | Fading |
| 26 | 710.5 | 684 | Fading |
| 27 | 693.5 | 684 | Fading |
| 28 | 677.5 | 684 | Fading |
| 29 | 677.5 | 684 | Fading |

Personal Projects arrow tip X 1204.7031 and anchor X 1204.7100. Absolute difference 0.0069 px.

All 114 Assets thumbnails returned load events. The engine showed 912 × 513 in the captured view.

Application was captured at 1920 × 1080 with animations paused and the truck animation at 0 ms (truck element X 960), matching the phase in the HEAD reference. The DEV browser visit exercised the barrier from the front at Y 68.80 and near its right edge at Y 58.00. At the right side of the Noting hog and wheelbarrow sprite the Player crossed from Y 80.53 in front to Y 60.43 behind. The scaffold check reached Y 59.50 beside the right scaffold. The Floor's minimum theoretical depth and the static scaffold depth are both 626.4 px, which prevents a lower Player depth.

### Captures

- Main [marker](../shots/05/main-marker.png), [Experience](../shots/05/main-experience.png), [Personal Projects](../shots/05/main-personal.png) and [arrow](../shots/05/main-arrow.png)
- [Application](../shots/05/application.png) and [HEAD reference](../shots/01/before/application-1920x1080.png)
- [Tour](../shots/05/tour.png), [Pet](../shots/05/pet.png) and [Personal](../shots/05/personal.png)
- [Engine Assets](../shots/05/engine-assets.png)

### Planner check (2026-12-16)

- Checked visually in `shots/05`:
  - The intro marker ring wraps the player's feet.
  - The Personal Projects hog and its glow paint over PostHog.
  - Application paint order matches `shots/01/before`.
  - The engine Assets tiles show images.
- Front scaffolds vs the player at the far Floor edge: keep HEAD's order, with the player in front. Walking behind them wasn't possible at HEAD either.
- The root `tsc` failure was in `fmt.config.ts`, a planner-owned file. Fixed: the config is now typed `NonNullable<UserConfig['fmt']>`, and `tsc` passes.
