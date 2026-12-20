# Brief: 3 alternative "Experience" marquee-sign variants

## Context
`/Users/msv/codeforfun/prehog` is a 2D hand-drawn cartoon street game (a portfolio site). When the player steps on the marker in front of the blue "Experience" shop, the scene dims around the shop, the shop's sign lights up, and a dialogue box opens.

We're iterating on that **sign** in a standalone HTML mockup:
- `mockup.template.html` is the source. Don't edit it.
- `build-mockup.py` inlines the assets and outputs `mockup.html`.

The user picked the **marquee** direction. Three marquee variants already exist: M1 arched crest, M2 scalloped, M3 star badge. They're built into the template; search for `marquee sign (D2)` in the CSS and `SHAPES` in the JS. Your job is **3 more marquee variants that are clearly different from those three and from each other**. The user will compare all of them side by side.

## Locked design decisions (respect them)
- **Style: hand-drawn cartoon**, matching the scene art: thick dark ink outlines (~4–5px, `var(--ink)`), flat fills, hard offset shadows, no blurry glows (no `filter: blur`, no `drop-shadow` glows, no soft `box-shadow` glow). Any "light" must be drawn as flat shapes. The user called the old neon sign "off, too plain, not cartoonish".
- **Marquee feel:** a bulb-lit theatre/fairground sign. Silhouette must not be a plain rectangle: give it a crest, badge, banner, ribbon, arrow, scallops or similar.
- **The word "Experience" is always readable**, even when idle (dull or unlit). When the player is on the marker, the sign "comes alive".
- **Lighting sequence when active:**
  1. One flourish: a bulb chase around once, ~700ms.
  2. A "ta-da": all bulbs flash twice together, ~900ms in, with a small squash or pop.
  3. Then hold steady, with only a subtle slow shimmer or occasional sharp twinkle.

  No constant busy blinking: it competes with the dialogue text the player is reading.
- **Letters:** cartoony, with a bouncy baseline (per-letter small y offset and rotation), a 3D extruded ink shadow and a pop as each one lights.
- **Bulbs:** chunky, with a white highlight dot and a thin ink ring. Twinkles are hard-edged 4-point stars.
- **Palette:** use the CSS variables `--ink`, `--mustard`, `--mustard-hi`, `--paper`, `--paper-2`, `--coral`, `--cornflower`, plus your own oklch values. It sits on a **blue awning**, so it must read well against `oklch(0.6 0.15 255)`-ish blue.
- **Font:** `Grandstander` (already loaded, weights 400–800).
- **Reduced motion:** `body.rm` means reduced motion. All animations and transitions are forced off by a global rule, so your **final lit state must be reachable without animations**. Put the lit end state in plain `.lit …` rules, not only in keyframes.

## The plug-in contract (the only thing you write)
Create **one file**: `/Users/msv/codeforfun/prehog/.scratch/marker-interaction/signs-<AUTHOR>.js`. It's plain script, not a module, and gets inlined into the page before the main script. It must push exactly 3 variants:

```js
SIGNS.push({
  id: '<prefix>1',            // unique; use your prefix (given in your task)
  label: 'Short name',        // shown on the toolbar button as "<author> · <label>"
  author: '<AUTHOR>',
  css: `...`,                 // injected while this variant is selected; scope every rule under .sign[data-sv="<id>"]
  mount(el) { /* build your DOM inside el */ },
})
```

- `el` is a 480×176px absolutely positioned box (`position:absolute; inset:0`). Draw the whole sign inside it. Inline SVG is welcome. It sits inside `.board`, which already does the tip-up flip on activation, so don't add your own flip.
- The sign is **active** when an ancestor has class `.lit`. Write selectors as `.lit .sign[data-sv="<id>"] …`. Activation adds `.lit`, deactivation removes it, and re-activation must replay the sequence. CSS animations keyed off `.lit` do that for free.
- Don't touch globals other than `SIGNS.push`. No external network resources. Wrap any helper functions inside `mount`.
- Coordinate space: the box is centered on the awning. Its top ~40px may overhang above the awning, which is fine for crests.

## Verify before you finish
1. `cd /Users/msv/codeforfun/prehog/.scratch/marker-interaction && python3 -I build-mockup.py /tmp/<AUTHOR>-mockup.html`. Use your own output path, never `mockup.html`.
2. Screenshot idle and lit for each of your ids with headless Chrome. Reduced motion shows the final lit state; headless can't capture mid-animation.
   ```
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1400,1000 --virtual-time-budget=2500 --screenshot=/tmp/<id>-lit.png "file:///tmp/<AUTHOR>-mockup.html?sign=<id>&x=300&motion=reduced"
   ```
   Use `x=120` instead of `x=300` for idle (player off the marker).
3. Look at the screenshots and fix anything that's clipped, misaligned, unreadable or glow-blurred.
4. Final message: the 3 ids with one line each on the concept, and the screenshot paths.

Don't edit any other file in the repo.
