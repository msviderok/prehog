
## UI Addendum

### Grill Summary

1. Complete redesign, made for simplicity. Keep only the capabilities the owner personally uses.
2. As few tabs as possible: zero tabs. Everything is on one screen.
3. Desktop only. The mobile viewport preview stays (Fit, Tablet 768×1024, Phone 390×844), scaled to fit.
4. Optimised for iteration speed. Hover previews apply instantly and kept changes autosave. Later, every other scene element becomes editable (asset audit after spec 3).
5. Layout: a texture library rail on the left, the game in the centre, an inspector rail on the right, and a 36px toolbar.
6. Library: search (`/`), All/Favorites/Recent, a pack Select, a square swatch grid with a ★ corner toggle, and itch.io packs inline under local results when searching.
7. Inspector: an object bar (Floor Select plus Undo/Redo/Reset/Favorite icon buttons), an Appearance section, and a Live section pinned to the bottom.
8. Sliders are label-scrub + track + number field. Double-clicking the track resets it.
9. Credits are tracked automatically whenever an asset is used. Spec 1 shows a credits line and a "+1 on publish" badge only. Automatic tracking is spec 2.
10. Quick actions are small icon buttons at the end of a section header or bar. Separate sections exist only where the content has no other home.
11. Every action has a quick tooltip: 300 ms for the first, instant within 400 ms after another closes. Shortcuts are shown as kbd.
12. Hover = preview, click = keep, `C` held = compare with the kept texture, `Esc` = cancel the preview.
13. Rails resize, snap closed below half their minimum to a 12px strip, toggle with `[` and `]`, and reset on double-click. Controls are shadcn/ui-sdk components.
14. Undo/redo up to 100 steps (⌘Z / ⇧⌘Z).
15. Publish sits in the toolbar and takes one click with no confirm. ⌘↵ publishes. Restore takes one click per revision row.
16. Draft status sits in the toolbar: Syncing draft… / Draft · not live / Live · rev N.
17. Motion follows emil-design-eng and animate: no motion on keyboard actions, frame, rails or swaps. Only press feedback, colour transitions, tooltip and menu enter, and section collapse.
18. Rails snap open and closed separately.
19. (Q31) Live credits are backend-only for now (spec 2).
20. (Q32, Q35) No iframe. The editor mounts in a shadow root on the game page (spike passed).
21. (Q33, Q37, Q38) Explicit Edit and Play modes. Backtick or the toolbar Play button toggles them. Clicking the editor while playing returns to Edit. Play shows a 2px teal ring around the game frame. Edit shows no ring.
22. (Q34) Three specs: 1 shell (this one), 2 credits backend, 3 cleanup and docs.
23. (Q39, Q40) Rail widths, open state and section collapse persist in localStorage. The engine always opens in Edit.

### Approval

Approved-at: 2026-12-16

> I like option B + publich in toolbar from option C

> ah, no, no ring for EDIT, only for game

### Mockup

Path: `.scratch/engine-redesign/mockup.html`
Chosen variant: B (rails) with Publish in the toolbar from C. This is the only layout in the final mockup.
Rejected variants (MUST NOT be implemented): A (single right sidebar), B with Publish inside the Live section header, C (bottom drawer).
Build and open: `node .scratch/engine-redesign/build-mockup.mjs && open .scratch/engine-redesign/mockup.html`

- Styling mode: `plain-css`.
  - **plain-css**: port `### CSS (verbatim)` verbatim. There is no class prefix: classes live inside the shadow root. The only allowed change is none.
- Use only existing tokens. Allowed exception: `--ease-out` (declared on `:host`).
- The mockup is the visual source of truth. Where the mockup and this spec differ, the spec wins:
  - The license Select options are `pickableLicenses`. The mockup's "CC-BY 4.0" and "Custom" options are mock data.
  - Mockup `.btn` = `.button`.
  - The mockup's `.game`, `.fit`, `.frame` and `.floor` are the real game page, positioned by `engine-frame.css`.
- Do NOT load design-ideation skills (`frontend-design`, `emil-design-eng`, `animate`, …). They invite redesign.

### CSS (verbatim)

Port into `engine/src/styles/editor.css` (below the existing `@import` lines):

```css
:host{--ease-out:cubic-bezier(0.23,1,0.32,1);all:initial;display:block;font:500 .75rem/1.5 var(--font-sans);color:var(--foreground)}
/* ================= TARGET STYLES (spec source) ================= */
.ed{display:grid;grid-template-rows:36px minmax(0,1fr);width:100%;height:100%;background:transparent;pointer-events:none;color:var(--foreground);font:500 .75rem/1.5 var(--font-sans);user-select:none}
.ed svg{width:14px;height:14px;flex:none}
.ed :focus-visible{outline:2px solid var(--sidebar-primary);outline-offset:-2px}

/* toolbar */
.tb{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;padding:0 6px 0 12px;background:var(--card);border-bottom:1px solid var(--border)}
.tb-path{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted-foreground)}
.tb-path b{color:var(--foreground);font-weight:500}
.tb-view{display:flex;align-items:center;gap:8px}
.tb-dims{color:var(--muted-foreground);font-variant-numeric:tabular-nums;min-width:72px;white-space:nowrap}
.tb-end{display:flex;align-items:center;justify-content:flex-end;gap:6px}
.draft{display:flex;align-items:center;gap:6px;color:var(--muted-foreground);white-space:nowrap;padding:0 4px;height:28px}
.dot{width:8px;height:8px;background:var(--muted-foreground)}
.draft[data-state=differs] .dot{background:var(--sidebar-primary)}
.draft[data-state=syncing] .dot{background:transparent;outline:2px solid var(--chart-1);outline-offset:-2px}
.draft[data-state=error] .dot{background:var(--destructive)}
.sep{width:1px;height:16px;background:var(--border)}

/* buttons (ui-sdk Button, Mira) */
.button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:28px;min-width:28px;padding:0 10px;border:1px solid var(--border);border-radius:var(--radius);background:var(--secondary);color:var(--foreground);font:inherit;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease,transform 100ms var(--ease-out)}
.button[data-variant=primary]{background:var(--primary);border-color:transparent;color:var(--primary-foreground)}
.button[data-variant=warn]{background:transparent;border-color:color-mix(in oklch,var(--destructive),transparent 50%);color:var(--destructive)}
.button[data-variant=ghost]{background:transparent;border-color:transparent}
.button[data-size=icon]{width:28px;padding:0}
.button[data-size=icon-sm]{width:24px;height:24px;min-width:24px;padding:0}
.button:disabled{opacity:.4;cursor:default}
@media (hover:hover) and (pointer:fine){
  .button:enabled:hover{background:color-mix(in oklch,var(--secondary),white 8%)}
  .button[data-variant=ghost]:enabled:hover{background:var(--muted)}
  .button[data-variant=primary]:enabled:hover{background:color-mix(in oklch,var(--primary),white 10%)}
  .button[data-variant=warn]:enabled:hover{background:color-mix(in oklch,var(--destructive),transparent 85%)}
}
.button:enabled:active{transform:scale(.97)}

/* segmented control (ui-sdk SegmentedControl) */
.seg{display:flex;gap:2px;padding:2px;background:var(--background);border:1px solid var(--border)}
.seg .button{height:24px;background:transparent;border-color:transparent;padding:0 8px;color:var(--muted-foreground)}
.seg .button[aria-pressed=true]{background:var(--secondary);color:var(--foreground);border-color:var(--border)}
@media (hover:hover) and (pointer:fine){.seg .button[aria-pressed=false]:enabled:hover{background:transparent;color:var(--foreground)}}
.seg.fill{flex:1}.seg.fill .button{flex:1}

/* select (ui-sdk Select) */
.select{display:inline-flex;align-items:center;justify-content:space-between;gap:6px;height:28px;padding:0 6px 0 8px;min-width:0;border:1px solid var(--input);background:var(--background);color:var(--foreground);font:inherit;cursor:pointer;transition:border-color 120ms ease}
.select span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.select svg{color:var(--muted-foreground)}
@media (hover:hover) and (pointer:fine){.select:hover{border-color:color-mix(in oklch,var(--foreground),transparent 70%)}}
.menu{position:fixed;z-index:40;min-width:160px;padding:4px;background:color-mix(in oklch,var(--popover),transparent 8%);backdrop-filter:blur(12px);border:1px solid var(--border);transform-origin:top left;animation:pop 150ms var(--ease-out)}
.menu button{display:flex;align-items:center;gap:8px;width:100%;height:28px;padding:0 8px;border:0;background:transparent;color:var(--foreground);font:inherit;text-align:left;cursor:pointer}
.menu button[aria-selected=true]::after{content:"";margin-left:auto;width:6px;height:6px;background:var(--sidebar-primary)}
.menu button:hover,.menu button:focus-visible{background:var(--accent);outline:0}
@keyframes pop{from{opacity:0;transform:scale(.97)}}

/* inputs (ui-sdk Input / NumberInput) */
.input{display:flex;align-items:center;gap:6px;height:28px;padding:0 8px;border:1px solid var(--input);background:var(--background);color:var(--muted-foreground)}
.input:focus-within{border-color:var(--sidebar-primary)}
.input input:focus-visible,.num:focus-visible{outline:0}
.input input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--foreground);font:inherit}
.input input::placeholder{color:var(--muted-foreground)}
kbd{display:inline-grid;place-items:center;min-width:16px;height:16px;padding:0 3px;border:1px solid var(--border);background:var(--card);color:var(--muted-foreground);font:500 10px/1 var(--font-sans)}
.num{width:52px;height:24px;padding:0 6px;border:1px solid var(--input);background:var(--background);color:var(--foreground);font:inherit;text-align:right;font-variant-numeric:tabular-nums}
.num:focus{outline:0;border-color:var(--sidebar-primary)}

/* body + rails */
.body{display:flex;min-height:0;min-width:0}
.rail{display:flex;flex-direction:column;flex:none;min-height:0;background:var(--card)}
.rail.left{width:var(--lw);border-right:1px solid var(--border)}
.rail.right{width:var(--rw);border-left:1px solid var(--border)}
.rail[data-snapping]{opacity:.45}
.handle{position:relative;flex:none;width:0;z-index:5}
.handle::before{content:"";position:absolute;inset:0 -4px;cursor:col-resize}
.handle::after{content:"";position:absolute;top:0;bottom:0;left:-1px;width:2px;background:transparent;transition:background-color 120ms ease}
.handle:hover::after,.handle[data-active]::after{background:var(--sidebar-primary)}
.strip{flex:none;width:12px;display:grid;place-items:center;padding:0;border:0;background:var(--card);color:var(--muted-foreground);cursor:pointer;transition:background-color 120ms ease,color 120ms ease}
.strip.left{border-right:1px solid var(--border)}.strip.right{border-left:1px solid var(--border)}
.strip:hover{background:var(--muted);color:var(--foreground)}
.strip svg{width:12px;height:12px}

/* left rail */
.lhead{display:grid;gap:8px;padding:10px 10px 8px;border-bottom:1px solid var(--border)}
.lrow{display:flex;gap:6px;min-width:0}
.lrow .select{flex:1}
.lscroll{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-gutter:stable;padding:8px 6px 8px 10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:4px}
.sw{position:relative;aspect-ratio:1;padding:2px;border:1px solid transparent;background:var(--background);cursor:pointer}
.sw img{display:block;width:100%;height:100%;object-fit:cover;image-rendering:pixelated;pointer-events:none}
.sw[aria-pressed=true]{background:var(--sidebar-primary);border-color:var(--sidebar-primary)}
.sw[data-preview]{border-color:var(--foreground)}
.sw:focus-visible{outline:2px solid var(--foreground);outline-offset:1px}
@media (hover:hover) and (pointer:fine){.sw:hover{border-color:color-mix(in oklch,var(--foreground),transparent 40%)}}
.fav{position:absolute;top:2px;right:2px;display:grid;place-items:center;width:18px;height:18px;padding:0;border:0;background:color-mix(in oklch,var(--background),transparent 40%);color:var(--foreground);opacity:0;cursor:pointer;transition:opacity 120ms ease}
.fav svg{width:11px;height:11px}
.fav[aria-pressed=true]{opacity:1;color:var(--chart-1)}
.fav[aria-pressed=true] svg{fill:currentColor}
@media (hover:hover) and (pointer:fine){.sw:hover .fav{opacity:1}}
.empty{padding:16px 0;color:var(--muted-foreground);font-weight:400}
.itch{margin-top:12px;border-top:1px solid var(--border)}
.pack{display:grid;grid-template-columns:40px minmax(0,1fr) auto;align-items:center;gap:8px;padding:6px 0}
.pack img{width:40px;height:40px;object-fit:cover;image-rendering:pixelated}
.pack b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pack small{display:block;color:var(--muted-foreground);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lfoot{display:flex;justify-content:space-between;gap:8px;padding:6px 10px;border-top:1px solid var(--border);color:var(--muted-foreground);font-variant-numeric:tabular-nums;white-space:nowrap}
.lfoot span:first-child{overflow:hidden;text-overflow:ellipsis}

/* sections (ui-sdk Collapsible) */
.sec{border-bottom:1px solid var(--border)}
.sech{display:flex;align-items:center;gap:4px;height:36px;padding:0 6px 0 4px}
.sect{display:flex;align-items:center;gap:4px;flex:1;height:28px;padding:0 4px;border:0;background:transparent;color:var(--foreground);font:600 .75rem var(--font-heading);cursor:pointer;text-align:left}
.sect svg{color:var(--muted-foreground);transition:transform 150ms var(--ease-out)}
.sec[data-open=false] .sect svg{transform:rotate(-90deg)}
.secb{display:grid;grid-template-rows:1fr;transition:grid-template-rows 150ms var(--ease-out)}
.sec[data-open=false] .secb{grid-template-rows:0fr}
.secb > div{overflow:hidden;min-height:0}
.secin{display:grid;gap:10px;padding:0 10px 12px}

/* right rail */
.rscroll{flex:1;min-height:0;overflow:auto;scrollbar-width:thin}
.obj{display:flex;align-items:center;gap:2px;height:44px;padding:0 6px 0 10px;border-bottom:1px solid var(--border)}
.obj .select{flex:1;margin-right:4px;font-weight:600}
.tex{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:8px;align-items:center}
.tex img{width:40px;height:40px;object-fit:cover;image-rendering:pixelated;border:1px solid var(--border)}
.tex b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tex small{display:block;color:var(--muted-foreground);font-size:11px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tex-actions{display:flex}
.badge{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;background:var(--muted);color:var(--muted-foreground);font-size:11px;white-space:nowrap}
.badge[data-tone=accent]{background:color-mix(in oklch,var(--primary),transparent 55%);color:var(--chart-1)}
.badge[data-tone=warn]{background:color-mix(in oklch,var(--destructive),transparent 82%);color:var(--destructive)}
.sheet{position:relative;justify-self:start;width:min(100%,192px);aspect-ratio:1;background:var(--background);border:1px solid var(--border);cursor:crosshair}
.sheet img{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.sheet .cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr)}
.sheet .cells button{border:0;padding:0;background:transparent;outline:1px solid color-mix(in oklch,var(--foreground),transparent 80%);outline-offset:-1px;cursor:crosshair}
.sheet .cells button:hover{outline-color:var(--foreground)}
.sheet .cells button[aria-pressed=true]{outline:2px solid var(--sidebar-primary);outline-offset:-2px}
.sl{display:grid;grid-template-columns:52px minmax(0,1fr) 52px;align-items:center;gap:8px;height:28px}
.sl-label{color:var(--muted-foreground);cursor:ew-resize}
.sl-label:hover{color:var(--foreground)}
.track{position:relative;height:20px;cursor:pointer;touch-action:none}
.track::before{content:"";position:absolute;left:0;right:0;top:8px;height:4px;background:var(--muted)}
.track .fill{position:absolute;left:0;top:8px;height:4px;background:var(--sidebar-primary)}
.track .thumb{position:absolute;top:4px;width:12px;height:12px;margin-left:-6px;background:var(--foreground);outline:1px solid var(--sidebar-primary)}
.track:focus-visible{outline-offset:2px}
.status{display:flex;gap:6px;align-items:center;margin:0;color:var(--muted-foreground);font-weight:400}
.status b{color:var(--foreground);font-weight:500}
.credit{margin:0;color:var(--muted-foreground);font-weight:400;line-height:1.5}
.credit b{color:var(--foreground);font-weight:500}
.licfix{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;padding:8px;border:1px solid color-mix(in oklch,var(--destructive),transparent 60%);background:var(--background)}
.licfix span{color:var(--destructive);display:flex;gap:6px;align-items:center}
.revs{display:grid}
.rev{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:8px;height:32px;border-top:1px solid var(--border)}
.rev:first-child{border-top:0}
.rev b{font-weight:500;font-variant-numeric:tabular-nums}
.rev span{color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rail.right .live{margin-top:auto;border-top:1px solid var(--border);border-bottom:0}
.rail.right .live .revs{max-height:192px;overflow:auto;scrollbar-width:thin}

.button[data-mode][aria-pressed=true]{background:var(--primary);border-color:transparent;color:var(--primary-foreground)}
.ed>.tb,.rail,.strip,.handle,.shield{pointer-events:auto}
.hole{flex:1;min-width:0}
.shield{position:fixed;z-index:3;cursor:default}
.shield[data-over]{cursor:crosshair}

/* tooltip (ui-sdk Tooltip) */
.tip{position:fixed;z-index:60;display:flex;align-items:center;gap:6px;padding:4px 8px;background:var(--foreground);color:var(--background);font:500 11px/1.4 var(--font-sans);pointer-events:none;white-space:nowrap}
.tip kbd{background:transparent;border-color:color-mix(in oklch,var(--background),transparent 70%);color:var(--background)}
.tip[data-anim]{animation:tip 125ms var(--ease-out)}
@keyframes tip{from{opacity:0;transform:scale(.97)}}
@media (prefers-reduced-motion:reduce){
  .button,.secb,.sect svg{transition:none}.button:enabled:active{transform:none}
  .tip[data-anim],.menu{animation:none}
}
```

Port into `src/components/game-ui/engine-frame.css`, replacing the whole file. These rules live in the light DOM:

```css
html[data-engine] [data-game-frame] {
  position: fixed;
  display: block;
  top: var(--engine-frame-top);
  left: var(--engine-frame-left);
  width: var(--engine-frame-width);
  height: var(--engine-frame-height);
  transform: scale(var(--engine-frame-scale, 1));
  transform-origin: 0 0;
  contain: layout paint;
  outline: 1px solid var(--border);
  box-shadow: 0 0 0 100vmax var(--background);
}
html[data-engine] [data-game-frame] > main {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
html[data-engine][data-engine-playing] [data-game-frame] {
  outline: 2px solid var(--sidebar-primary);
  outline-offset: calc(2px / var(--engine-frame-scale, 1));
}
.engine-host {
  position: fixed;
  inset: 0;
  z-index: var(--z-tooltip);
  pointer-events: none;
}
```

`EngineHost.layout(next)` sets these on `<html>`, in CSS px:

- `--engine-frame-width` and `--engine-frame-height`: the logical size, i.e. `fitFrame().width` / `.height`.
- `--engine-frame-scale`: `fitFrame().scale`.
- `--engine-frame-top` and `--engine-frame-left`: the centring offset, `inset + 12 + (available − size × scale) / 2`.

It toggles `data-engine-playing` when `playing` is true. Changes apply synchronously, with no transition.

### DOM/Class Contract

```html
<!-- light DOM, created by EngineToggle -->
<div class="engine-host" data-engine-host>
  #shadow-root (open)
    <style>{editor.css with :root → :host}</style>
    <div class="ed" style="--lw:{left.width}px;--rw:{right.width}px">
      <!-- Toolbar -->
      <header class="tb">
        <div class="tb-path"><b>{scenePath}</b> · {copy.sceneTitle}</div>
        <div class="tb-view">
          <Button data-mode aria-pressed="{mode==='play'}">{Play|Pencil icon}{copy.play|copy.playing}</Button>
          <span class="sep"></span>
          <div class="seg" role="group" aria-label="{copy.previewWidth}">
            <Button aria-pressed data-view="fit">{Monitor}{copy.fit}</Button>
            <Button aria-pressed data-view="tablet">{Tablet}{copy.tablet}</Button>
            <Button aria-pressed data-view="phone">{Smartphone}{copy.phone}</Button>
          </div>
          <span class="tb-dims">{frameLabel(frame)}</span>
        </div>
        <div class="tb-end">
          <span class="draft" data-state="{syncing|differs|live|error}"><span class="dot"></span>{copy.draft*}</span>
          <Button data-variant="primary">{Upload}{copy.publish|copy.publishing}</Button>   <!-- or data-variant="warn" {TriangleAlert}{copy.license} -->
          <span class="sep"></span>
          <Button data-variant="ghost" data-size="icon" aria-label="{copy.exit}">{LogOut}</Button>
        </div>
      </header>
      <div class="body">
        <!-- Left rail (open) | <Button class="strip left">{GripVertical}</Button> (closed) -->
        <aside class="rail left" aria-label="{copy.library}" [data-snapping]>
          <div class="lhead">
            <label class="input">{Search}<Input placeholder="{copy.search}"/><kbd>/</kbd></label>
            <div class="lrow">
              <div class="seg" role="group" aria-label="{copy.show}">
                <Button aria-pressed>{copy.all}</Button><Button aria-pressed>{copy.favorites}</Button><Button aria-pressed>{copy.recent}</Button>
              </div>
              <Select class="select">{copy.allPacks | pack title}</Select>
            </div>
          </div>
          <ScrollArea class="lscroll">
            <div class="grid" role="grid" aria-label="{copy.floorTextures}">
              <Button class="sw" aria-label="{name}" aria-pressed="{kept}" [data-preview] tabindex="{0|-1}">
                <img src="{thumb}" alt="" loading="lazy">
                <span class="fav" role="button" aria-label="{copy.favorite}" aria-pressed="{fav}">{Star}</span>
              </Button>
            </div>
            <p class="empty">{copy.empty*}</p>
            <section class="sec itch" data-open>            <!-- only when search text is not blank -->
              <div class="sech"><Button class="sect" aria-expanded>{ChevronDown}{copy.itchPacks} <span class="badge">{n}</span></Button></div>
              <div class="secb"><div>
                <div class="pack"><img alt=""><div><b>{title}</b><small>{creator} · {license|copy.licenseUnknown}</small></div>
                  <Button>{Download}{copy.import}</Button> | <span class="badge">{Check}{copy.added}</span></div>
                <!-- several uploads: rows of <div class="pack"> per upload with an Import Button each, under the pack row -->
              </div></div>
            </section>
          </ScrollArea>
          <div class="lfoot"><span>{hovered or kept name}</span><span>{copy.count}</span></div>
        </aside>
        <RailHandle class="handle" role="separator" aria-orientation="vertical" aria-label="{copy.resize}" [data-active]/>
        <main class="hole" aria-label="{copy.game}"></main>
        <RailHandle class="handle" .../>
        <!-- Right rail (open) | <Button class="strip right">{GripVertical}</Button> (closed) -->
        <aside class="rail right" aria-label="{copy.inspector}" [data-snapping]>
          <div class="obj">
            <Select class="select">{copy.floor}</Select>
            <Button data-variant="ghost" data-size="icon" aria-label="{copy.undo}">{Undo2}</Button>
            <Button … aria-label="{copy.redo}">{Redo2}</Button>
            <Button … aria-label="{copy.reset}">{RotateCcw}</Button>
            <Button … aria-label="{copy.addFavorite|copy.removeFavorite}" aria-pressed>{Star}</Button>
          </div>
          <ScrollArea class="rscroll">
            <section class="sec appearance" data-open>
              <div class="sech"><Button class="sect" aria-expanded>{ChevronDown}{copy.appearance}</Button></div>
              <div class="secb"><div><div class="secin">
                <div class="tex"><img alt=""><div><b>{name}</b><small>{pack} · {license|copy.licenseUnknown}</small></div>
                  <div class="tex-actions"><Button data-size="icon-sm" aria-label="{copy.source}">{ExternalLink}</Button><Button aria-label="{copy.copyPath}">{Copy}</Button></div></div>
                <div class="sheet"><img alt="{name} sprite sheet"><div class="cells"><Button aria-label="Tile {n}" aria-pressed/>×cols×rows</div></div>  <!-- sheets only -->
                <div>
                  <div class="sl"><span class="sl-label">{copy.tile}</span><Slider class="track"/><NumberInput class="num"/></div>
                  <!-- Opacity, Hue: same -->
                </div>
              </div></div></div>
            </section>
          </ScrollArea>
          <section class="sec live" data-open>
            <div class="sech"><Button class="sect" aria-expanded>{ChevronDown}{copy.live}</Button></div>
            <div class="secb"><div><div class="secin">
              <div class="licfix"><span>{TriangleAlert}{copy.licenseLabel}</span><Select class="select">{copy.pickLicense}</Select></div>  <!-- missing review only -->
              <p class="credit"><b>{copy.credits}</b> {pack} — {creator} · {license} <span class="badge" data-tone="accent">{copy.plusOne}</span></p>
              <div class="revs"><div class="rev"><b>{copy.rev}</b><span>{image} · {date} · {copy.from}</span>
                <span class="badge" data-tone="accent">{copy.liveBadge}</span> | <Button data-size="icon-sm" aria-label="{copy.restore}">{History}</Button></div></div>
            </div></div></div>
          </section>
        </aside>
      </div>
    </div>
    <div class="shield" style="top;left;width;height = frame rect" [data-over]></div>   <!-- Edit mode only -->
    <div class="layer"></div>   <!-- popup container: Tooltip (.tip), Select menus (.menu) -->
</div>
```

| Element | Event | Behaviour | Timing |
|---|---|---|---|
| `.sw` | pointerenter | preview = {kept, id, crop: null} → `hall.apply`; set `data-preview`; `.lfoot` name | 0 ms |
| `.grid` | pointerleave | preview = null → apply kept | 0 ms |
| `.sw` | click / Enter | keep (history record, pushRecent, local draft, sync timer) | sync after 1500 ms idle |
| `.sw` | ArrowLeft/Right/Up/Down | roving tabindex (cols = round(gridWidth / 60)); previews the focused swatch | 0 ms |
| `.fav` | click | toggleFavorite; stopPropagation (does not keep) | 0 ms |
| `.input input` | input | filterAssets + matchPacks; itch `discover` request | itch request debounced 250 ms |
| `.sl-label` | pointerdown+move | scrub: value += dx × (max − min) / 300, clamped and stepped; preview only | 0 ms; keep on pointerup |
| `.track` | drag / dblclick / ArrowLeft/Right (+Shift ×10) | Slider drag previews and commits on release; dblclick resets to `original`; arrows commit | 0 ms |
| `.num` | Enter / blur | parse the number, clamp, keep; Escape restores the shown value | 0 ms |
| `.cells button` | click | crop = n, keep | 0 ms |
| `.handle` | pointerdown+move | `dragRail`; `data-active`; `data-snapping` on the rail when snapping | 0 ms, no transition |
| `.handle` | pointerup | `releaseRail`; persist | 0 ms |
| `.handle` | dblclick | `resetRail`; persist | 0 ms |
| `.strip` | click | `toggleRail` (open at last) | 0 ms |
| `.sect` | click | toggles `data-open`; persist | `.secb` 200 ms `--ease-out` (CSS) |
| `.seg [data-view]` | click / 1 2 3 | view → `fitFrame` → `layout` | 0 ms |
| `[data-mode]` | click / backtick | toggle Edit ↔ Play | 0 ms |
| `.ed` (any) | pointerdown while playing | mode = edit (shield returns, ring off) | 0 ms |
| `.shield` | pointermove | hit-test `rectOf("floor")` → `data-over` + `highlight` | 0 ms |
| `.shield` | click | inside floor: select floor (no-op today) | 0 ms |
| `.shield` | pointerleave | `highlight(null)`, remove `data-over` | 0 ms |
| Publish | click / ⌘↵ | flush pending sync, then publish | text "Publishing…" until it resolves |
| License? | click | expand Live if collapsed; scroll `.licfix` into view; open its Select | 0 ms |
| `.licfix` Select | change | write review, sync | 0 ms |
| Restore | click | rollback(revision) | 0 ms |
| Exit | click | flush local draft; `engine.exit()`; unmount | 0 ms |
| Tooltip trigger | hover / focus | show `.tip` 300 ms after enter; instant (no `data-anim`) if one closed < 400 ms ago | 300 / 0 ms |
| keys (Edit) | `/` `[` `]` `1` `2` `3` `F` `C` (held) `Esc` ⌘Z ⇧⌘Z ⌘↵ | via `resolveKey`; `C` keyup ends compare; `Esc` blurs the field and cancels the preview | 0 ms |
| `.cmp` label | compare active | rendered in the shadow root, absolutely centred 10px below the frame top | 0 ms |

Focus: popups trap nothing. Esc closes an open Select or Tooltip first. Opening the engine focuses nothing; the game stays unfocused until Play.

### Copy Deck

| Key | String |
|---|---|
| sceneTitle | Personal hall |
| play | Play |
| playing | Playing |
| playTip | Play the game |
| editTip | Back to edit |
| previewWidth | Preview width |
| fit | Fit |
| tablet | Tablet |
| phone | Phone |
| viewTip | {Fit\|Tablet\|Phone} width |
| scaledTip | Scaled to fit between the rails |
| draftSyncing | Syncing draft… |
| draftDiffers | Draft · not live |
| draftLive | Live · rev {n} |
| draftError | Draft not saved · {message} |
| publish | Publish |
| publishing | Publishing… |
| publishTip | Publish draft to the live hall |
| publishSameTip | Live already matches the draft |
| license | License? |
| licenseTip | Pick a license before publishing |
| exit | Exit engine · draft is kept |
| library | Library |
| search | Search textures and itch.io |
| show | Show |
| all | All |
| favorites | Favorites |
| recent | Recent |
| allPacks | All packs |
| packTip | Filter by pack |
| floorTextures | Floor textures |
| favorite | Favorite |
| emptyFavorites | No favorites yet. Press F on a texture. |
| emptySearch | No local textures match. |
| emptyAll | Nothing here yet. |
| itchPacks | itch.io packs |
| itchEmpty | No free packs match “{q}”. |
| licenseUnknown | license unknown |
| import | Import |
| importing | Importing… |
| importTip | Download, index and add to the library |
| added | Added |
| count | {n} textures |
| resize | Drag to resize · drag closed to snap |
| showLibrary | Show library |
| showInspector | Show inspector |
| game | Game |
| inspector | Inspector |
| floor | Floor |
| objectTip | Selected object · click it in the game |
| undo | Undo |
| redo | Redo |
| reset | Reset to original floor |
| addFavorite | Add to favorites |
| removeFavorite | Remove from favorites |
| appearance | Appearance |
| source | Open source page |
| copyPath | Copy asset path |
| sheetAlt | {name} sprite sheet |
| tileN | Tile {n} |
| tile | Tile |
| opacity | Opacity |
| hue | Hue |
| scrubTip | Drag to adjust {label} |
| trackTip | Double-click to reset |
| valueLabel | {label} value |
| live | Live |
| licenseLabel | License |
| pickLicense | Pick license… |
| credits | Credits |
| plusOne | +1 on publish |
| rev | rev {n} |
| from | from {n} |
| liveBadge | Live |
| restore | Restore rev {n} to live |
| floorTip | Floor · click to select |
| comparing | Comparing · kept texture |
| emptyScene | No editable objects in this scene. |
| emptySceneHint | The floor is editable in the personal hall. |
| applyFailed | Couldn’t load {name}. Kept the previous texture. |

Kbd hints shown in tooltips: Play/Edit `` ` ``, Fit `1`, Tablet `2`, Phone `3`, Undo `⌘Z`, Redo `⇧⌘Z`, Publish `⌘↵`, Favorite `F`, Resize and Show library `[`, Show inspector `]`, Search `/`.

Units shown in `.num`: Tile `px`, Opacity `%`, Hue `°`. Steps: Tile 16, Opacity 1, Hue 1.

Empty scene (no hall): both rails stay. The left rail is disabled and the right rail shows `emptyScene` and `emptySceneHint` as `.empty`. Publish is hidden.

`applyFailed` is shown in the `.lfoot` name slot (in the colour `var(--destructive)`) until the next hover.

## Clarifications

### v1 — 2026-12-16 — Initial spec

Supersedes: none
