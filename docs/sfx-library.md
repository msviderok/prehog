# SFX library

Find footsteps that sound right while playing Prehog. The first version lets a designer hear any sound effect, compare [footstep candidates](../GLOSSARY.md) with the current game audio and keep a shortlist. Choosing what ships is a separate decision.

## Find a sound

Open **SFX** beside art in the local development editor. Browse the free itch.io sound effects feed or paste an itch.io pack URL to reach a pack outside the feed. Filter listed packs by title. Verify that the selected download is free before fetching it, including for pasted URLs.

Download a pack locally on demand, filter its files by name and play individual clips. Keep the pack URL, creator and available license evidence with each sound. Mark missing or unclear terms **License unknown**. A free download alone says nothing about reuse rights. Unknown terms allow local listening and shortlisting. This workflow never publishes audio.

## Hear it in motion

Choose a recording that already contains a walk, or select individual step sounds. Adjust volume and pace in a simulated walk. Switch between walking and running before starting a trial.

| Candidate        | Walking                                                                                       | Running                                         |
| ---------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Recording        | Loop at the chosen playback rate                                                              | Double that rate, including the pitch change    |
| Individual steps | Trigger at the chosen interval, varying the selection without immediate repeats when possible | Halve the interval and keep the pitch unchanged |

The simulation and the in-game trial share the selected files and playback settings. A single step can repeat on its own.

## Compare while playing

Start a **Footstep trial** and return to play. Movement controls playback. Keep the game's stereo positioning and depth-based volume. A compact **Original / Candidate** toggle stays available while walking. Only one footstep source plays at a time.

The candidate follows the player across scenes. **Original** always uses the current scene's sound. For example, start on concrete, enter the tour with the candidate active, then switch to **Original** and hear stone. Switch back to resume the same candidate. Reset or reload ends the trial and restores normal playback.

## Keep a shortlist

Save any clip or a complete footstep candidate locally. Reopening a candidate restores the exact files, playback mode, volume and pace alongside the source and license information for each file. Reopening does not start a trial.

A successful comparison survives a reload in two ways. The game plays its original footsteps again, and the designer can reopen the shortlisted setup and hear it as configured. No trial or shortlist entry changes shared game data or replaces a shipped file.
