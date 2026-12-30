# Experience Stages open inside the Player's phone instead of a fullscreen dialog

Past-work **Experience Stages** (Stages 1–4) always open inside the **Player**'s handheld phone—unfolding the iHog Doo-Oh into `StageSite`, or rotating any other phone skin 90° into a wide right-docked landscape shell running `HogBrowser` (staying portrait with narrow `Browser` below the Doo-Oh room threshold). We retired fullscreen `StageDialog` for Stages 1–4 so every stage has a single handheld reading surface without jarring phone-to-modal roundtrips. Stage 5 ("Imagining PostHog") stays a deliberate standalone dialog exception because it is an interactive future-facing finale rather than a scanned past-work site.

## Considered Options

- **Keep fullscreen `StageDialog` as a desktop fallback for non-Duo phones.** Rejected because non-Duo players had to open narrow `Browser`, click expand into a modal dialog, and bounce back into the phone on close—two competing reading surfaces for the same content.
- **Move Stage 5 into the phone/Doo-Oh as a fifth scannable QR stage.** Rejected because keeping Stage 5 as a non-QR capstone plaque and standalone dialog marks the shift from past career history to imagining the future at PostHog.
- **Drop QR scanning in **Experience** and open stage overlays directly on `E`.** Rejected because scanning a **Stage Sign** ties the room physically to the phone and lets scanned sites remain accessible from the phone anywhere in the game.

## Consequences

- Every non-Duo phone skin (illustrated skins with protruding hardware extras and portrait pixel-art frames) must support a clean 90° landscape rotation with its chin acting as a vertical side navigation strip.
- Resizing across the `640×481` landscape / non-deck threshold switches seamlessly between landscape `HogBrowser` and portrait `Browser` while preserving the shared browser session.
- `StageDialog` is removed; `-viewTransition.ts` remains only for Stage 5's `PostHogImaginationDialog`.
