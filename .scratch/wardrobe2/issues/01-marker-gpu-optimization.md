# Interaction Point: The Marker GPU Meltdown (and How We Fixed It)

**Status:** needs-design
**Area:** interaction
**Scene:** Wardrobe 2 ("How I Built This Website")

## Goal

Add an interactive point inside the **Wardrobe 2** scene documenting the original CSS 3D marker implementation, why it made a MacBook spin up and grill legs, how we isolated each bottleneck, and the compositor-only rewrite that dropped GPU/CPU usage by ~70–99% while keeping all 14 prism sides.

## The Story (Source Material for the Interaction)

### 1. The Initial Implementation

To build glowing, undulating 3D cylinder markers on `/main` without WebGL or a canvas:

- **Geometry:** 11 markers × 14 `<span>` sides = **154 DOM nodes** inside `transform-style: preserve-3d`.
- **Spin & Wave:** Registered `@property --ry` and `@property --wave-phase` animated every frame, plugged into `calc()` / `cos()` to drive `transform: scaleY(var(--sy))`.
- **Glow & Pulse:** Each of the 14 sides ran `blinkBright` (`filter: brightness(...)`) plus `box-shadow` glow (doubled from `10px` to `20px` when standing inside), dead `text-shadow`, and `transition: all`.
- **Standing-in-Marker Effects:**
  - Linked buildings (`asset[data-highlight="true"]`) ran `asset-shadow-float`, animating `filter: brightness(...) blur(0.5px → 3px)` every frame.
  - The Experience sign ran `blinkNeonSign`, animating `filter: drop-shadow(...)` blur radius (`1px–18px`) across 15 keyframes.
- **Culling:** None — all 11 markers kept animating even when scrolled offscreen.

### 2. The Symptom

Standing in a marker (or even idling on `/main`) caused GPU fans to spin up and memory to climb.

- **Activity Monitor (live Helium + bare Chrome repro):** **~30–38% hardware GPU**, **633.6 MB GPU memory** from the marker scene alone.
- **Chrome trace (10 markers × 14 sides):** **100–123% GPU CPU**, **58–69% Renderer CPU**, **234–437 ms/s `RecalcStyle`**, **330–580 ms/s main-thread tasks**.

### 3. The Investigation (Single-Variable Ablation)

Testing one CSS feature at a time isolated four Chromium/Blink pipeline traps:

1. **Animated `filter: brightness()` on 154 3D `will-change` layers** → ~50% of GPU CPU alone. Each `filter` forces an offscreen GPU render target + shader pass per side per frame.
2. **Animating `@property` inside `calc()` / `cos()`** → `RecalcStyle` stuck on the main thread (`234–437 ms/s` vs `0.2 ms/s` with native `transform`).
3. **Animated blur radii when standing in a marker:**
   - `asset-shadow-float` (`blur(0.5px → 3px)`): **+26% GPU**, `63/s` GPU `RasterTask`s (invalidates cached bitmap every frame).
   - `blinkNeonSign` (`drop-shadow` blur `1px–18px`): **+12% GPU**.
4. **No offscreen culling** — 8–9 offscreen markers kept burning GPU layers.

### 4. The Fix (Compositor-Only Rewrite)

Moved every animation onto the compositor thread (`transform` + `opacity` only) while keeping the exact 14-sided 3D prism look:

- **`src/styles/marker.component.css`:**
  - Replaced `@property --ry` / `--wave-phase` + `blinkBright` with native `marker-spin-y` (`transform: rotateX(-15deg) rotateY(0→360deg)`) and `marker-side-wave` (`scale` + `opacity`).
  - Replaced `brightness()` boost on `[data-collided="1"]` with static `color-mix()` colors.
  - Replaced 14 per-side `box-shadow`s (and dead `text-shadow` / `transition-all`) with one radial base halo (`.marker::before`).
  - Auto-scaled wave delay: `calc(var(--i) * (-2000ms / var(--len, 14)))`.
- **`src/routes/_authed/-components/interactive-layer/InteractiveNode.marker.tsx`:**
  - Added `IntersectionObserver` (`rootMargin: '200px'`) to set `data-offscreen="1"` and pause offscreen markers (`animation-play-state: paused`).
  - Tested `10` sides, then restored `POLYGON_SIDES = 14` since compositor-only quads are cheap.
- **`src/styles/asset.component.css`:**
  - Fixed blur rasterized once on `[data-highlight="true"] > [data-asset-shadow]:after`; `asset-shadow-float` now animates only `opacity` + `transform: scale()`.
  - Removed permanent `will-change` from idle `.asset::before` / `::after`.
- **`src/styles/animations.css` & `src/routes/_authed/main/-scenery.tsx`:**
  - Static `drop-shadow` on active Experience sign + compositor-only `opacity` flicker in `blinkNeonSign`.

### 5. Before vs After

| Metric | Before | After (all 10 visible + active) | After (3 visible, idle) |
| --- | ---: | ---: | ---: |
| GPU CPU | 100.2–123.4% | 34.0% | 20.7% |
| GPU Memory | ~633 MB | 108 MB | 128 MB |
| Renderer CPU | 58.4–69.2% | 12.4% | 13.2% |
| RecalcStyle/s | 234–437 ms/s | 0.0 ms/s | 0.0 ms/s |
| Main-thread Tasks/s | 330–580 ms/s | 1.8 ms/s | 1.2 ms/s |

## Ideas for the In-Game Interaction

- **Toggleable "Grill My Mac" vs "Compositor-Only" mini-demo** (or before/after metrics card — avoid actually re-enabling the GPU burner by default!).
- Short breakdown of the 4 Chromium traps (filter passes, `@property` in `cos()`, animated blur radius, offscreen layers) with the live 14-sided marker right next to it.
- Keep `wardrobe2` out of Wardrobe 1 scope per `.scratch/wardrobe/map.md`.

## Previous Code Implementation (for Re-Creation / Live Demo)

Exact pre-optimization snippets so the original behavior can be reproduced on demand (e.g., for a single-marker toggleable demo in Wardrobe 2).

### 1. Marker Prism (`src/styles/marker.component.css`)

```css
.marker-polygons {
  @apply absolute top-0 left-0 size-full origin-center game-transform transform-3d;
  @apply animate-spinY;

  transition:
    scale 420ms cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 180ms ease-out;

  --len: attr(data-len type(<number>), 0);
  --bottom-clip-path: attr(data-bottom-clip-path type(*), none);

  --rx: -15deg;
  --prism-radius: calc(var(--marker-width) / 2);
  --wave-phase: 0deg;
  --single-side-angle: calc(360deg / var(--len, 1));

  --side-width: calc(var(--marker-width) * sin(180deg / var(--len, 1)));
  --side-offset: calc((var(--marker-width) - var(--side-width)) / 2);
  --side-apothem: calc(var(--prism-radius) * cos(180deg / var(--len, 1)) - 1px);
  --side-static-h-fraction: 0.7;
  --side-static-h: var(--marker-height) * var(--side-static-h-fraction);
  --side-wave-amplitude: calc(1 - var(--side-static-h-fraction));

  scale: calc(1 + var(--collided, 0) * 0.15);
  animation-delay: calc(var(--delay) * -500ms);
  animation-duration: calc(10s - (var(--collided, 0) * 5s));

  /* Prism side */
  & > * {
    @apply absolute border-shade-ph-mustard-yellow/10 bg-ph-mustard-yellow transition-all will-change-transform;
    @apply animate-flactuate-height;

    --angle: calc(var(--i) * var(--single-side-angle));
    --wave-angle: calc((var(--i) + 0.5) * var(--single-side-angle));
    --wave: calc((cos(var(--wave-angle) + var(--wave-phase)) + 1) / 2);
    --sy: calc(var(--side-static-h-fraction) + var(--wave) * var(--side-wave-amplitude));
    filter: brightness(110%);
    width: var(--side-width);
    height: var(--marker-height);
    transform-origin: bottom center;
    transform: translateX(var(--side-offset)) scaleY(var(--sy)) rotateY(var(--angle)) translateZ(var(--side-apothem));
    border-radius: 26px 26px 0 0;
    border-width: 1px 1px 0 0;
    box-shadow: 0px 0px calc(10px + var(--collided, 0) * 10px) 1px var(--ph-mustard-yellow);
    text-shadow: 0px 0px calc(10px + var(--collided, 0) * 10px) 1px var(--ph-mustard-yellow);
    animation-delay: calc(var(--i) * -300ms);
  }

  /* Bottom polygon */
  &:after {
    @apply absolute top-1/2 left-1/2 bg-ph-mustard-yellow;
    content: '';
    width: calc(var(--marker-width) * 1);
    height: calc(var(--marker-width) * 1);
    overflow: hidden;
    transform: translate(-50%, -50%) translateY(calc(var(--marker-height) / 2)) rotateX(90deg);
    clip-path: var(--bottom-clip-path);
    filter: brightness(calc(120% + var(--collided, 0) * 20%));
  }
}
```

### 2. Marker Keyframes & Custom Properties (`src/styles/animations.css`, `src/styles/properties.css`)

```css
@property --ry {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}
@property --wave-phase {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

/* @theme */
--animate-spinY: spinY 10s linear infinite;
--animate-flactuate-height: flactuateHeight 2s linear infinite, blinkBright 2s linear infinite;

@keyframes spinY {
  0% { --ry: 0deg; }
  100% { --ry: 360deg; }
}

@keyframes flactuateHeight {
  0% { --wave-phase: 0deg; }
  100% { --wave-phase: 360deg; }
}

@keyframes blinkBright {
  0%,
  100% {
    filter: brightness(calc(110% + var(--collided, 0) * 20%));
  }
  50% {
    filter: brightness(calc(120% + var(--collided, 0) * 20%));
  }
}
```

### 3. Highlighted Building Float Shadow (`src/styles/asset.component.css`)

```css
@keyframes asset-shadow-float {
  0%,
  100% {
    filter: brightness(var(--asset-shadow-low-brightness, 0.22)) blur(0.5px);
    opacity: var(--asset-shadow-low-opacity, 0.75);
    transform: scale(var(--asset-shadow-low-scale, 0.94));
  }
  50% {
    filter: brightness(var(--asset-shadow-peak-brightness, 0.32)) blur(var(--asset-shadow-peak-blur, 3px));
    opacity: var(--asset-shadow-peak-opacity, 0.3);
    transform: scale(var(--asset-shadow-peak-scale, 0.8));
  }
}

/* Also on idle .asset::before and .asset::after (every asset in the scene): */
.asset:before { will-change: filter, transform, translate, scale, opacity; }
.asset:after  { will-change: transform, translate, scale; }
```

### 4. Experience Neon Sign (`src/styles/animations.css`)

```css
@keyframes blinkNeonSign {
  0%   { filter: drop-shadow(0 0 5px var(--ph-mustard-yellow)); }
  7%   { filter: drop-shadow(1px -1px 11px var(--ph-mustard-yellow)); }
  13%  { filter: drop-shadow(-2px 1px 6px var(--ph-mustard-yellow)); }
  21%  { filter: drop-shadow(2px 0 16px var(--ph-mustard-yellow)); }
  29%  { filter: drop-shadow(-1px -2px 8px var(--ph-mustard-yellow)); }
  38%  { filter: drop-shadow(2px 1px 13px var(--ph-mustard-yellow)); }
  46%  { filter: drop-shadow(-2px 0 1px var(--ph-mustard-yellow)); }
  48%  { filter: drop-shadow(3px -1px 14px var(--ph-mustard-yellow)); }
  54%  { filter: drop-shadow(1px 2px 18px var(--ph-mustard-yellow)); }
  63%  { filter: drop-shadow(-1px -1px 9px var(--ph-mustard-yellow)); }
  71%  { filter: drop-shadow(2px -1px 14px var(--ph-mustard-yellow)); }
  79%  { filter: drop-shadow(-2px 1px 6px var(--ph-mustard-yellow)); }
  88%  { filter: drop-shadow(1px 0 12px var(--ph-mustard-yellow)); }
  94%  { filter: drop-shadow(-1px -2px 7px var(--ph-mustard-yellow)); }
  100% { filter: drop-shadow(0 0 5px var(--ph-mustard-yellow)); }
}
```

### 5. Marker Component (`src/routes/_authed/-components/interactive-layer/InteractiveNode.marker.tsx`)

- `POLYGON_SIDES = 14`, no `IntersectionObserver` / `data-offscreen` attribute — all 11 markers on `/main` stayed running continuously regardless of viewport visibility.
