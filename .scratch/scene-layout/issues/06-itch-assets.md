# 06: itch.io library in the Assets tab, placed in Scenes via UploadThing

Status: resolved
Area: engine, convex
Blocked by: 05
Spec: `.scratch/scene-layout/itch/SPEC.md`

Ticket 04 orphaned the itch.io browser by mistake. This ticket puts it back as the source of new Scene assets. Uploads go through UploadThing (user decision, 2026-12-16).

## Comments

- 2026-12-16 — planner (Opus): Sol ran out of quota partway through. At the user's call ("Opus (me) now"), the planner implemented the rest. The deviations are in spec clarification v4.
  - **Passes:** engine check, root tsc, `convex dev --once` (DEV), engine build, verify:ds, `vp build` and `vp fmt --check` on every touched file. Engine logic tests: 41/41. Convex upload tests: 6/6. Full `vp test`: 159 pass; the 8 failing files are the existing baseline.
  - **Not verified:** the manual browser checklist. That covers the real UploadThing upload, the itch grid, Add to scene and the prod Assets tab.
