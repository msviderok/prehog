# SFX composer stores local recipes and exports stitched WebM/Opus loops

The SFX composer in `Assets > Sound` (replacing `SfxBrowser`) builds Footstep candidates from Project and downloaded itch.io clips, saves editable **SFX recipes** in a git-ignored local folder (e.g. `.itch-library/recipes/`), and exports **Baked loops** only: a single looping WebM/Opus file added to UploadThing and `src/audio/manifest.json`. Preview and export share the same Web Audio graph—on export the browser renders the seeded sequence via `OfflineAudioContext` to WAV, and the dev server transcodes it to WebM/Opus via `ffmpeg` (reusing `scripts/itch` encoding).

## Considered Options

- **Git-tracked recipes in `src/audio/recipes/`.** Rejected so intermediate scratchpads stay private; only the baked WebM/Opus asset and `manifest.json` enter git.
- **Exporting kits of individual step files plus JSON metadata.** Rejected because the game already plays footsteps from single looping WebM/Opus files (`concrete.webm`, `stone.webm`, `floor.webm`).
- **Rendering and encoding purely in Python/`ffmpeg`.** Rejected because Web Audio (`OfflineAudioContext`) guarantees export matches the live preview and live `FootstepTrial` with no drift.
- **Hard-blocking export on unknown itch.io licenses.** Rejected in favor of recording source packs, URLs, and license evidence in the recipe and surfacing a warning/review step on export.

## Consequences

- Re-editing a baked sound later requires the local recipe file; git tracks only the final WebM/Opus and `manifest.json`.
- Export requires the dev server (`ffmpeg` + UploadThing credentials); the composer remains dev-only like the asset library.
- Loop length is exact and reproducible: `stepCount ÷ pace` with a deterministic seed driving no-repeat selection and volume/pitch jitter.
- Unknown licenses warn during export review rather than blocking experimentation.
