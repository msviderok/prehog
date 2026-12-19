# Scene Layouts live in Convex as versioned Revisions

Every Scene's Layout (asset placement, Obstacles, Floor edges, spawn, Encounter markers) and the shared Perspective are stored in Convex. They are not stored as JSON or TSX in the repo. Admins edit a Draft in the engine, then publish it as a numbered Revision that goes live for every player without a deploy, and they can roll back to any earlier Revision. We chose this so layout can be tuned live in production. The cost is that git no longer shows where things sit: to see the current layout, read the live Revision, not the scene files.

## Considered Options

- **JSON per Scene in the repo, written by the dev server.** Rejected because every layout tweak would need a commit and a deploy.
- **Repo baseline with Convex overrides.** Rejected because there would be two sources of truth for a single position.

## Consequences

- A Scene can't draw until its live Revision has loaded. There is no bundled fallback.
- The engine ships to production, but only for admins. The asset library stays dev-only because it reads files from the local disk.
- This replaces the personal-hall floor publishing (`hall_*` tables), which was generalized from one floor material to whole Layouts.
