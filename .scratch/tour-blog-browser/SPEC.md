---
title: Tour stage dialog → "Hog Browser" (v1)
labels: [ready-for-agent]
owner-design: claude-opus-5-5 (all design decisions are final)
implementer: codex gpt-6.2-sol (implementation only)
---

# Hog Browser — implementation spec (v1)

You are implementing a design that is **already finished**. Every visual and behavioural decision is made.
Your job is to reproduce it exactly in the Solid/TanStack codebase. You make **zero** design decisions.

## 0. Read first, in this order

1. This file, top to bottom, before touching code.
2. `.scratch/tour-blog-browser/mockup.template.html`: the **visual and behavioural source of truth**.
   - The CSS in that file is the CSS you ship (ported, see §6).
   - The JS in that file is the behaviour you ship (rewritten in Solid, see §7).
   - Build and open it: `python3 -I .scratch/tour-blog-browser/build-mockup.py && open .scratch/tour-blog-browser/mockup.html`.
3. `DESIGN.md` (locked design system) and `convex/_generated/ai/guidelines.md` (not needed; no Convex work here).
4. Existing code you will change: `src/routes/_authed/tour/-StageDialog.tsx`, `-stageOne.tsx`, `-tourStages.tsx`, `-stageOneContent.json` (read only), `-scenery.tsx` (only the `<StageDialog>` call site).

**Conflict rule:** if this spec and the mockup disagree, the spec wins. If something is not covered by either, **stop and ask**. Do not invent.

Do **not** load design-ideation skills (`frontend-design`, `emil-design-eng`, etc.) for this task. They invite redesign. This spec replaces them.

## 1. What we are building (one paragraph)

The content area of `StageDialog` (used by all 4 tour stages) becomes one cartoon-but-realistic **browser window**.
- Each company (e.g. Yedynka, PettersonApps) is a **website** with a playful domain (`hoglet.dev`, `full-stack-hog.com`).
- Each project is a **blog post** on that site.
- The window has:
  - real-feeling tabs
  - per-tab back/forward history
  - an omnibox with search suggestions
  - a bookmarks bar listing the company sites
  - a status bar showing link URLs on hover
  - a faux-native link tooltip
  - a settings menu with one toggle ("Use sidebar")
- Plain click navigates in the current tab. Cmd/Ctrl+click opens a background tab, Cmd/Ctrl+Shift+click opens a foreground tab, and middle-click opens a background tab.

Final variant set (all others were rejected — do NOT implement S1/S3/H1/H3/A1/A3 or a variant switcher):
- **Site model S2**: one site per company, bookmarks bar.
- **Home H2 "Magazine"**: hero + intro + one featured post card + grid of the rest.
- **Article A2 "Margin notes"**: 68ch column + sticky right aside (When / Built with / Numbers / Visit).
- **Nav**: index → article. Sidebar is **off by default**, toggled in the browser Settings menu.

## 2. Hard rules (MUST / MUST NOT)

MUST:
1. Port the mockup CSS **verbatim** into `browser.css` (§6). Same property values, same order, same breakpoints. Only class names get the `hb-` prefix.
2. Use only existing tokens: `--ph-*`, `--notebook-bg`, `--foreground`, `--muted-foreground`, `--border`, `--ring`, `--shadow-2xs…md`, `--radius-sm|base|lg`, `--duration-*`, `--ease-*`, `--font-sans|display|mono`.
3. Keep the browser state logic in **pure TypeScript** (`state.ts`, no Solid imports) with vitest tests (§5).
4. Every in-window navigation goes through **one** component, `<HogLink>` (§7.1). No other element may call `navigate`/`openTab` for links.
5. Respect `prefers-reduced-motion` exactly as the mockup's final `@media` block does.
6. All copy strings come from §9, verbatim (straight vs curly quotes, ellipsis `…`, en dashes as given).
7. Run and pass every gate in §10 before declaring done.

MUST NOT:
1. Add colors (no hex, no `rgb()`, no new `oklch()` literals; `color-mix(in oklch, var(--token) N%, transparent)` with existing tokens **is** allowed — the mockup uses it).
2. Add fonts. Sole exception: `.hb-ntip` uses `font-family: system-ui, -apple-system, sans-serif` (intentional faux-OS tooltip).
3. Add radii other than `var(--radius-sm|base|lg)`, `50%` (traffic lights, switch thumb), and `0` (ntip, flattened media inside cards).
4. Add shadows other than `var(--shadow-*)` tokens (the existing `0 4px 0 0` keycap shadow is not yours to touch).
5. Use `transition: all` / `transition-all` anywhere.
6. Use Tailwind utility classes for anything inside the browser window. The window is styled **only** by `browser.css`. (The dialog header outside the window keeps its existing Tailwind classes.)
7. Create new `src/components/ui/*` primitives, touch `src/styles/index.css`, or modify `DESIGN.md`.
8. Use portals for any in-window overlay (menus, suggestions, tooltips). Everything renders **inside** `.hb-win` with `position: absolute` (the scene is CSS-scaled; portals/`fixed` break, see §7.9).
9. Add keyboard shortcuts (A/D/W/S are **removed**; keyboard nav is deferred). Only Esc remains (existing keycap).
10. Sync anything to the real URL / router search params. The address bar is fake.
11. Commit, push, or open a PR. Leave changes in the working tree.

## 3. Files

Create everything under `src/routes/_authed/tour/-browser/` (the `-` prefix keeps it out of the router).

| File | Exports | Notes |
|---|---|---|
| `types.ts` | `BrowserSite`, `BrowserPost`, `MediaSlot`, `LiveLink`, `PageRef`, `HistoryEntry`, `BrowserTab`, `BrowserState` | §4 |
| `sites.ts` | `SITE_DOMAINS`, `FAVICON_BG`, `slugify`, `plainText`, `readingMinutes`, `excerpt`, `urlOf`, `titleOf`, `allRefs`, `normalizeUrl`, `parseUrl`, `homeRef`, `refKey` | pure, no JSX imports except types |
| `sites.test.ts` | vitest | §5.2 |
| `state.ts` | `MAX_TABS`, `createInitialState`, `navigate`, `openTab`, `closeTab`, `activateTab`, `goBack`, `goForward`, `saveScroll`, `activeTab`, `currentEntry` | pure, immutable updates, §5 |
| `state.test.ts` | vitest | §5.1 |
| `store.ts` | `useBrowserSession(stageId, sites)` | Solid wrapper: keeps a module-level `Map<string, BrowserState>` so tabs survive dialog close/reopen in the session; settings in localStorage |
| `stageOneSites.ts(x)` | `createStageOneSites(): BrowserSite[]` | adapter from `-stageOneContent.json` (§4.2) |
| `browser.css` | — | ported CSS, §6 |
| `HogBrowser.tsx` | `HogBrowser` | window root, §7 |
| `TabStrip.tsx` | `TabStrip` | traffic lights, tabs, +, narrow pill + tab list |
| `Toolbar.tsx` | `Toolbar` | back/fwd/reload, `Omnibox`, settings button + menu |
| `Omnibox.tsx` | `Omnibox` | |
| `SettingsMenu.tsx` | `SettingsMenu` | |
| `BookmarksBar.tsx` | `BookmarksBar` | |
| `StatusBar.tsx` | `StatusBar` | |
| `NativeTooltip.tsx` | `NativeTooltip` | |
| `Favicon.tsx` | `Favicon` | |
| `HogLink.tsx` | `HogLink`, `BrowserActionsContext` | §7.1 |
| `Media.tsx` | `MediaFigure`, `MediaThumb` | replaces `StoryMedia` styling |
| `pages/SiteMasthead.tsx` | | |
| `pages/HomePage.tsx` | | H2 |
| `pages/ArticlePage.tsx` | | A2 |
| `pages/NewTabPage.tsx` | | |
| `pages/NotFoundPage.tsx` | | |
| `pages/PageFrame.tsx` | | chooses page + optional sidebar layout |

Modify:
- `-StageDialog.tsx`: rewrite per §8.
- `-tourStages.tsx`: replace `items: () => TourStageTabItem[]` with `sites: () => BrowserSite[]`; convert stages 2–4 drafting content to `BrowserSite` objects (§4.3). Delete `TourStageTabItem` and `TourStageProject`.
- `-stageOne.tsx`:
  - Keep the story parser (`renderStory`/`renderTerms`, now taking a `Term` component, §7.12).
  - Delete `createStageOneItems`, `StoryMedia` and `StoryTerm`; they are replaced by `MediaFigure` and `HogTerm`.
  - Move the remaining code into `-browser/stageOneSites.tsx`, then delete `-stageOne.tsx`.
- `-scenery.tsx`: pass `sites={stage.sites}` instead of `items`.

Delete: `ProjectDossierCard`, the stacked-layout toggle, the two-column notebook layout, the vertical project tabs, the "Stage 2 → 2019" footer, the hotkey hint footer, `KeycapTabs` usage inside `StageDialog`.

## 4. Data model

### 4.1 Types (copy verbatim)

```ts
// types.ts
import type { JSX } from 'solid-js'

export interface MediaSlot {
  id: string
  kind: 'image' | 'gif' | 'video'
  aspect: `${number}:${number}`
  src: string | null
  caption: string
  todo: string
}

export type LiveLink =
  | { kind: 'external'; href: string; hostname: string } // real URL → "Visit {hostname}" button
  | { kind: 'todo' } // PLACEHOLDER_URL → dev-only dashed "Live link TODO"
  | { kind: 'was-live'; display: string } // link_display_only → "Was live at {display}"
  | { kind: 'badge'; label: string; definition: string } // badge → solid chip with StoryTerm popover
  | { kind: 'none' }

export interface BrowserPost {
  siteId: string
  slug: string
  title: string
  period: string
  minutes: number | null // null = hide "N min read"
  excerpt: string
  stack: string[]
  metrics: { value: string; label: string }[]
  heroMedia: MediaSlot | null // = media[0]
  live: LiveLink
  /** Renders the article body. MUST omit the hero media token. Called per render. */
  body: () => JSX.Element
}

export interface BrowserSite {
  id: string // kebab, unique across ALL stages, key into SITE_DOMAINS
  name: string // "Yedynka"
  domain: string // "hoglet.dev"
  role: string
  period: string
  subtitle: string
  intro: () => JSX.Element // rendered inside .hb-prose
  introMedia: MediaSlot[]
  posts: BrowserPost[] // length >= 1
}

export type PageRef =
  | { kind: 'home'; siteId: string }
  | { kind: 'post'; siteId: string; slug: string }
  | { kind: 'new-tab' }
  | { kind: 'not-found'; url: string }

export interface HistoryEntry { ref: PageRef; scrollTop: number }
export interface BrowserTab { id: string; entries: HistoryEntry[]; index: number }
export interface BrowserState { tabs: BrowserTab[]; activeId: string; nextId: number }
```

### 4.2 Stage 1 adapter (`createStageOneSites`)

For each JSON tab `t` (index `i`):
- `id = t.tab.toLowerCase()` → `yedynka`, `pettersonapps`
- `domain = SITE_DOMAINS[id]`; `name = t.tab`; `role = t.role`; `period = t.period`; `subtitle = t.subtitle`
- `intro = () => <p>{t.intro}</p>`; `introMedia = t.media ?? []`
- For each project `p`:
  - `slug = slugify(p.title)`
  - `title = p.title`; `period = p.period`
  - `minutes = readingMinutes(p.content)`; `excerpt = excerpt(p.content, 30)`
  - `stack = p.stack ?? []`; `metrics = p.metrics ?? []`
  - `heroMedia = p.media[0] ?? null`
  - `live`:
    - if `p.link` is a URL → `{ kind: 'external', href, hostname: new URL(href).hostname }`
    - else if `p.link === 'PLACEHOLDER_URL'` → `{ kind: 'todo' }`
    - else if `p.link_display_only` → `was-live`
    - else if `p.badge` → `badge`
    - else `none`
  - `body = () => renderStory(p.content, p.media, p.pullQuote, seenTerms, { skipMediaId: p.media[0]?.id })`
    - Use the existing parser from `-stageOne.tsx`, unchanged except the `skipMediaId` option and the media/pullquote elements per §6/§7.7.
    - `seenTerms` is a `Set` created **per body render**, not shared across posts. This changes current behaviour on purpose: each post is its own page.

`sites.ts` functions (exact semantics; must match the mockup):

```ts
export const SITE_DOMAINS: Record<string, string> = {
  yedynka: 'hoglet.dev',
  pettersonapps: 'full-stack-hog.com',
  'post-pettersonapps': 'hog-wild.io',
  'overlay-analytics': 'hog-on-a-mission.app',
  valora: 'whole-hog.dev',
  'base-ui-solid': 'open-sow-rce.org',
}
export const FAVICON_BG = ['--ph-hedgehog-body', '--ph-light-cornflower-blue', '--ph-soft-green', '--ph-mustard-yellow'] as const // by site index within its stage, modulo 4
slugify(s): NFKD normalize → strip combining marks → lowercase → '&' → ' ' → /[^a-z0-9]+/g → '-' → trim '-'
plainText(s): '[[term|def]]' → 'term'; remove '{{…}}' tokens
readingMinutes(s): max(1, ceil(wordCount(plainText(s)) / 220))
excerpt(s, n=30): first n whitespace-separated words of plainText(s), joined by ' ', + '…' if truncated
urlOf(ref): 'new-tab' → ''; 'not-found' → ref.url; 'home' → `${domain}/`; 'post' → `${domain}/${slug}`
titleOf(ref): 'new-tab' → 'New tab'; 'not-found' → 'Page not found'; 'home' → site.name; 'post' → post.title
allRefs(sites): for each site in order: home, then each post in order
normalizeUrl(u): trim, lowercase, strip /^https?:\/\//, strip /^www\./, strip trailing '/'+
parseUrl(u): first ref in allRefs with normalizeUrl(urlOf(ref)) === normalizeUrl(u), else null
homeRef(sites): { kind: 'home', siteId: sites[0].id }
```

Expected slugs (stage 1):
- `ukrainer`
- `auto-dealer-cms-airport-stand-builder`
- `har-archive-360-panorama-tool`
- `news-push-notifications`
- `miss-world`
- `kerdowney-africa`
- `tuneview`
- `recruiting-hiring-platform`
- `turkish-aliexpress`

### 4.3 Stages 2–4

Convert each existing tab item to a `BrowserSite`:
- Sites: `post-pettersonapps`, `overlay-analytics`, `valora`, `base-ui-solid`.
- `name = trigger` string; `role`, `subtitle = title`, `period` from the stage `period.label ?? String(period.from)`.
- `intro = () => <>{existing description JSX}</>`; `introMedia = []`.
- Each project becomes a post:
  - `title` is the existing string; `slug = slugify(title)`; `minutes = null`; `excerpt = ''` (card renders no `<p>` when empty).
  - `stack = []`, `metrics = []`, `heroMedia = null`.
  - `live`:
    - Existing `link: { href }` → `{ kind: 'external', href, hostname: new URL(href).hostname }`. This applies to Valora (`valora.xyz`) and base-ui-solid (`github.com`). Ignore the old `children` text; the button reads `Visit {hostname}`.
    - Else badge → `{ kind: 'badge', label: <badge string>, definition: '' }`. When `definition` is `''`, render the plain solid chip without a popover.
  - `body = () => <>{existing content JSX}</>`.
- Keep all existing drafting text verbatim.

## 5. State machine (`state.ts`) — pure functions, immutable

```ts
export const MAX_TABS = 12
createInitialState(home: PageRef): BrowserState // one tab 't1' with [ {ref: home, scrollTop: 0} ], index 0; nextId 2
navigate(s, ref): BrowserState   // active tab: drop entries after index, push {ref, scrollTop:0}, index++
openTab(s, ref, { foreground }): { state: BrowserState; opened: string | null } // opened=null when tabs.length === MAX_TABS (state unchanged)
                                  // new tab inserted at activeIndex+1; activeId changes only if foreground
closeTab(s, id, home): BrowserState // remove; if none left → fresh single tab on `home` (new id), active;
                                  // else if closing active → activate right neighbour (same index), else left
activateTab(s, id): BrowserState
goBack(s) / goForward(s): BrowserState // no-op at bounds
saveScroll(s, scrollTop): BrowserState // writes active tab's current entry
activeTab(s) / currentEntry(s)
```

IDs are `'t' + nextId`, then `nextId++`. Never reuse IDs.

### 5.1 `state.test.ts` — required cases (each its own `it`)

1. Initial state has one tab at home, `canGoBack` false (index 0).
2. `navigate` pushes; then `goBack` returns to home; then `goForward` returns to post.
3. `navigate` after `goBack` truncates forward history.
4. `openTab` background: tab inserted right after active; `activeId` unchanged.
5. `openTab` foreground: inserted right after active and becomes active.
6. `openTab` the same ref twice creates **two** tabs (duplicates allowed).
7. `openTab` at 12 tabs returns `opened: null` and identical state.
8. `closeTab` active middle tab activates right neighbour; closing active last tab activates left neighbour.
9. `closeTab` inactive tab keeps `activeId`.
10. `closeTab` the only tab yields a fresh home tab with a **new** id.
11. `saveScroll` then `navigate` then `goBack` restores the saved `scrollTop` on the entry.
12. Each tab has independent history (navigate in tab A does not affect tab B).
13. Functions never mutate their input (deep-freeze input in test).

### 5.2 `sites.test.ts`

- `slugify` on all 9 stage-1 titles yields the 9 slugs in §4.2.
- `urlOf` / `parseUrl` round-trip for every ref of stage 1.
- `parseUrl` accepts `HTTPS://WWW.Hoglet.dev/Ukrainer/`.
- `parseUrl('hoglet.dev/nope')` → `null`.
- `excerpt` adds `…` only when truncated.
- `readingMinutes` ≥ 1.

## 6. CSS port (`browser.css`)

1. Copy from `mockup.template.html` the CSS starting at the comment `BROWSER WINDOW` through the end of the `<style>` block.
2. Do **not** copy: `:root` tokens, `*`, `body`, `button, input`, `.dev*`, `.stagewrap`, `.dialog*`, `.dhead*`, `.stage-asset*`, `.esc`. The app already has those.
3. Prefix **every** class selector with `hb-`. Examples: `.win` → `.hb-win`, `.tab.active` → `.hb-tab.hb-active`, `.menu .row.on` → `.hb-menu .hb-row.hb-on`. Element selectors (`a`, `p`, `figure`, `figcaption`, `blockquote`, `dl`, `dd`, `dt`, `h1–h4`, `svg`, `input`, `small`, `b`) stay as-is but only under an `hb-` class (they already are).
4. Rename `@keyframes`: `wobble` → `hb-wobble`, `shake` → `hb-shake`, `tabIn` → `hb-tab-in`, `favPop` → `hb-fav-pop`, `load` → `hb-load`, `menuIn` → `hb-menu-in`.
5. Rename container names: `win` → `hb-win`, `vp` → `hb-vp`.
6. Replace `--hud`, `--hud-card`, `--hud-ink` (mockup-only variables) as follows:
   - Elements using them (`.hb-tip`) get `data-surface="hud"` in markup.
   - The CSS uses `background: var(--background); color: var(--foreground);`. The tooltip arrow `::before` uses `background: var(--background)`.
7. Replace the literal `#000` inside `--shadow-*` usages: there are none once you use the tokens (the app's tokens already resolve to `--shadow-color`).
8. Import it once at the top of `HogBrowser.tsx`: `import './browser.css'`.
9. The faux "Esc" keycap and the scenery dialog chrome are **existing** components; do not restyle them.

Element-to-class mapping is given inline in §7 for every component. Use exactly those classes; add none, drop none.

## 7. Components and behaviour

The DOM below is normative (tags, classes, ARIA). `{…}` = dynamic.

### 7.0 `HogBrowser`

```tsx
<HogBrowser stageId sites onCloseRequest onZoomToggle zoomed />
```
- Root: `<div class="hb-win" data-surface="paper">`.
- Children, in order: `TabStrip`, `Toolbar`, `BookmarksBar`, `<div class="hb-seam"><div class="hb-loadbar" /></div>`, `<div class="hb-viewport"><div class="hb-scroller" ref>…PageFrame…</div><StatusBar/><NativeTooltip/></div>`.
- Owns `useBrowserSession(stageId, sites)`.
- Exposes `consumeEscape(): boolean` to the parent via a `ref`-style callback prop `escapeLatch` (§7.10).

### 7.1 `HogLink` — the only navigation element

```tsx
<HogLink to={PageRef} class="hb-…">children</HogLink>
```
Renders `<a href={'#' + urlOf(to)} class="hb-lnk {class}" data-hb-link>`.

The `href` is harmless on purpose: a native right-click "Open in new tab" lands on the tour page.

| Event | Condition | Action |
|---|---|---|
| `click` | no modifier | `preventDefault`; `navigate(to)`; restart load bar |
| `click` | `metaKey \|\| ctrlKey`, no shift | `preventDefault`; `openTab(to, {foreground:false})`; play bg-tab animation |
| `click` | `(metaKey \|\| ctrlKey) && shiftKey` | `preventDefault`; `openTab(to, {foreground:true})`; restart load bar |
| `auxclick` | `button === 1` | `preventDefault`; `openTab(to, {foreground:false})` |
| `mousedown` | `button === 1` | `preventDefault` (suppresses autoscroll cursor) |
| `pointerenter` | — | status bar shows `'https://' + urlOf(to)` |
| `pointerleave` | — | status bar hides; native tooltip cancels/hides |
| `pointermove` | — | (re)arm native tooltip per §7.9 |

- When `openTab` returns `opened: null`, add class `hb-shake` to `.hb-tabs`. Remove it on `animationend`, then re-add on the next attempt.
- Keyboard Enter on a focused link fires `click` and goes through the same path.

### 7.2 `TabStrip`

```html
<div class="hb-strip">
  <div class="hb-lights">
    <button type="button" class="hb-light hb-r" data-glyph="×" aria-label="Close" />
    <button type="button" class="hb-light hb-y" data-glyph="–" aria-label="Minimize" />
    <button type="button" class="hb-light hb-g" data-glyph="+" aria-label="Zoom" aria-pressed={zoomed} />
  </div>
  <div class="hb-tabs" role="tablist" aria-label="Open tabs">
    <!-- per tab -->
    <div class="hb-tab {hb-active} {hb-enter} {hb-bg}" role="tab" aria-selected tabindex={active?0:-1}>
      <Favicon ref /><span class="hb-t">{titleOf}</span>
      <button type="button" class="hb-x" aria-label="Close tab">×</button>
    </div>
  </div>
  <button type="button" class="hb-newtab-btn" aria-label="New tab">+</button>
  <button type="button" class="hb-tabpill" aria-haspopup="menu" aria-expanded><Favicon/><span class="hb-t"/><span class="hb-n">{count}</span></button>
  <!-- when pill open -->
  <div class="hb-menu hb-tablist" role="menu">… rows: <div class="hb-row {hb-on}" role="menuitem"> Favicon, <span class="hb-t">, close <button class="hb-nb" style="width:24px;height:24px;box-shadow:none">×</button> … then <div class="hb-row" role="menuitem">+ New tab</div></div>
</div>
```

Behaviour:
- **Tab click**: activate. No load bar.
- **Tab middle-click (`auxclick`, button 1)**: close. **× click**: `stopPropagation` + close.
- **New tab**:
  - `hb-enter` is applied for exactly one animation on mount (remove on `animationend`).
  - `hb-bg` is added too when it was opened in the background.
  - After a new tab mounts, call `scrollIntoView({block:'nearest', inline:'nearest'})` on the active tab.
- **`+`**:
  - `openTab({kind:'new-tab'}, {foreground:true})`.
  - Then focus the omnibox input and enter editing mode with an empty value.
- **Traffic lights**:
  - **Red**: `onCloseRequest()`, same path as Esc.
  - **Yellow**: restart the `hb-wobble` class and show `<span class="hb-tip" data-surface="hud">Nice try</span>` inside the button for 1200 ms.
  - **Green**: `onZoomToggle()`.
- **Narrow window** (CSS container `hb-win` ≤ 639px): `.hb-tabs` and `.hb-newtab-btn` are hidden and `.hb-tabpill` is shown (pure CSS, already in the port).
  - Pill click toggles the tab list.
  - Clicking a row activates that tab and closes the list.
  - Pointerdown outside the list or Esc closes it (Esc sets the escape latch).

### 7.3 `Toolbar`

```html
<div class="hb-toolbar">
  <button class="hb-nb" aria-label="Back" disabled={index===0}>{chevron-left svg}</button>
  <button class="hb-nb" aria-label="Forward" disabled={index===last}>{chevron-right svg}</button>
  <button class="hb-nb" aria-label="Reload">{reload svg}</button>
  <Omnibox/>
  <button class="hb-nb" aria-label="Browser settings" aria-haspopup="dialog" aria-expanded>{settings svg}</button>
  <SettingsMenu/>  <!-- when open -->
</div>
```
- Use the **exact SVG path data** from the mockup `ICON` object, not lucide icons: `back`, `fwd`, `reload`, `lock`, `search`, `img`, `ext`, `settings`.
- Back and Forward call `goBack`/`goForward` and restart the load bar. Reload only restarts the load bar.

### 7.4 `Omnibox`

```html
<div class="hb-omni {hb-editing}">
  <div class="hb-field">{lock svg | search svg}<input aria-label="Address and search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded aria-controls="hb-sugg-{stageId}" aria-activedescendant />
    <div class="hb-shown"><span class="hb-d">{domain}</span><span class="hb-p">{path}</span></div>  <!-- or <span class="hb-ph">Search posts or type an address</span> on new-tab -->
  </div>
  <div class="hb-menu hb-sugg" role="listbox" id="hb-sugg-{stageId}"> rows: <div class="hb-row {hb-on}" role="option" aria-selected id><Favicon/><span class="hb-tt">{title}</span><span class="hb-uu">{url}</span></div> </div>
</div>
```

**Display state** (not editing):
- The input value is the current URL, but its text is transparent; `.hb-shown` overlays it.
- `domain` = text before the first `/`; `path` = the rest, including the leading `/`.
- The icon is `search` on new-tab and `lock` everywhere else.

**Entering edit mode** (on focus):
- Set editing, set value = current URL, select all, open suggestions.

**Suggestions**:
- List = `allRefs(sites)` filtered by fuzzy subsequence match of the query against `titleOf + ' ' + urlOf`, case-insensitive.
- Empty query shows the first 8. Max 8 rows.
- The selection index starts at 0.
- When nothing matches, render `<div class="hb-menu hb-sugg"><div class="hb-empty">No post matches “{q}”. Press Enter to go to this address.</div></div>`.

**Keys**:
- **ArrowDown/ArrowUp** wrap the selection.
- **Enter** picks, in order:
  1. `parseUrl(value)` exact match
  2. the selected suggestion
  3. if the trimmed value is non-empty, `{kind:'not-found', url: normalizeUrl(value)}`

  Then `navigate` and exit edit mode.
- **Esc** exits edit mode, restores the display, and sets the escape latch.
  - `preventDefault`. Do not blur explicitly; blur happens naturally on re-render.

**Pointer and blur**:
- Clicking a suggestion row navigates (`mousedown` + `preventDefault` to keep focus, act on `click`).
- Blur exits edit mode after 120 ms unless focus came back to the input.

### 7.5 `SettingsMenu`

```html
<div class="hb-menu hb-settings" role="dialog" aria-label="Browser settings">
  <div class="hb-mh">Settings</div>
  <div class="hb-setrow">
    <div class="hb-lab"><b id="hb-sbl-{stageId}">Use sidebar</b><small>List every post next to the page.</small></div>
    <button type="button" class="hb-switch" role="switch" aria-checked={sidebar} aria-labelledby="hb-sbl-{stageId}" />
    <span class="hb-tip" data-surface="hud">Oooh, so niche.</span>   <!-- conditional, see below -->
  </div>
</div>
```

**Toggling**:
- Clicking anywhere on `.hb-setrow` toggles `sidebar`.
- Persist it to `localStorage['prehog:hog-browser:settings']` as `{"sidebar":boolean}`, wrapping both read and write in try/catch. The default is `false`.
- Before toggling, save the scroll position.

**"Oooh, so niche." tip**: render it **only while `sidebar === true`**, and then when either:
- (a) for 1600 ms right after toggling ON, or
- (b) while the pointer is over `.hb-setrow` or the switch has `:focus-visible`.

Never show it while off.

**Closing**: the menu closes on a pointerdown outside it and on the settings button, or on Esc (which sets the escape latch). Focus returns to the settings button on Esc.

### 7.6 `BookmarksBar`

`<nav class="hb-bookmarks" aria-label="Bookmarks">` containing one `<HogLink to={home(site)} class="hb-bm"><Favicon/>{site.name}</HogLink>` per site, in stage order.

### 7.7 Pages (`PageFrame` decides)

| ref | Render |
|---|---|
| `new-tab` | `NewTabPage` |
| `not-found` | `NotFoundPage` |
| `home`/`post`, sidebar off | `<div class="hb-page"><SiteMasthead/>{HomePage|ArticlePage}</div>` |
| `home`/`post`, sidebar on | `<div class="hb-page hb-sb"><SiteMasthead/><div class="hb-navlayout"><nav class="hb-sidebar" aria-label="All posts">{per post: <HogLink class="hb-on?">{title}<small>{period}</small></HogLink>}</nav><div class="hb-main">{page}</div></div></div>` |

**SiteMasthead**:
```html
<header class="hb-mast">
  <HogLink to={home} class="hb-brand">{Favicon md}{domain}</HogLink>
  <nav><HogLink to={home} class={home? 'hb-on'}>Posts</HogLink></nav>
</header>
```

**HomePage (H2)**, inside `<div class="hb-wide">`:
1. `<section class="hb-hero"><h1>{role} at {name}</h1><p class="hb-sub">{subtitle}</p><div class="hb-meta"><span class="hb-chip hb-solid">{period}</span><span>{n} posts</span></div></section>`
2. `<div class="hb-prose" style="margin-top:24px">{intro()}</div>`, then each `introMedia` → `MediaFigure`.
3. `<h2 class="hb-h2">Posts</h2>`
4. The featured card is post[0]:
   ```html
   <HogLink class="hb-feature {hb-nothumb if no thumb}">{MediaThumb aspect "16 / 10"}<div class="hb-body"><div class="hb-meta"><span>{period}</span><span>{N} min read</span></div><h3>{title}</h3><p>{excerpt}</p>{chips of first 4 stack items}</div></HogLink>
   ```
5. `<div class="hb-grid">` containing a card for each remaining post:
   ```html
   <HogLink class="hb-card">{MediaThumb "16 / 9"}<div class="hb-body"><div class="hb-meta">…</div><h3/><p/></div></HogLink>
   ```

`<span>{N} min read</span>` is omitted when `minutes === null`; `<p>` is omitted when `excerpt === ''`.

**ArticlePage (A2)**:
```html
<article class="hb-margin">
  <div>
    <header class="hb-ahead"><div class="hb-kicker"><HogLink to={home}>{site.name}</HogLink><span>{period}</span></div><h1 class="hb-atitle">{title}</h1><div class="hb-meta"><span>{N} min read</span></div></header>
    <div class="hb-inline-notes">{chips(stack)}{metrics dl}</div>
    {heroMedia && <MediaFigure hero/>}
    <div class="hb-prose">{body()}</div>
    <footer class="hb-afoot"><div class="hb-inline-notes" style="margin:0">{Live}</div>
      <nav class="hb-pager" aria-label="More posts">{prev && <HogLink class="hb-prev"><small>Previous post</small><b>{title}</b></HogLink>}{next && <HogLink class="hb-next"><small>Next post</small><b>{title}</b></HogLink>}</nav></footer>
  </div>
  <aside aria-label="Post details">
    <div><h4>When</h4><div>{period}</div></div>
    {stack.length>0 && <div><h4>Built with</h4>{chips}</div>}
    {metrics.length>0 && <div><h4>Numbers</h4>{metrics dl}</div>}
    {Live && <div>{Live}</div>}
  </aside>
</article>
```

- **Chips**: `<div class="hb-chips"><span class="hb-chip">{x}</span>…</div>`.
- **Metrics**: `<dl class="hb-metrics"><div><dd>{value}</dd><dt>{label}</dt></div>…</dl>`. `dd` comes before `dt` on purpose, to match the mockup.
- **`Live` by kind**:

| kind | Render |
|---|---|
| `external` | `<a class="hb-visit" href target="_blank" rel="noreferrer">Visit {hostname} {ext svg}</a>`. A real link: **not** a HogLink, no status bar. |
| `todo` | dev only: `<span class="hb-visit hb-todo">Live link TODO</span>`; prod: nothing |
| `was-live` | `<span class="hb-meta">Was live at {display}</span>` |
| `badge` | `<span class="hb-chip hb-solid"><HogTerm text={label} definition={definition}/></span>`, or the plain label when the definition is empty |
| `none` | nothing |

- **Prose body**:
  - Paragraphs are `<p>`; terms use `HogTerm` (§7.12), **not** `StoryTerm`.
  - The pull quote is a plain `<blockquote>`: no classes; CSS comes from `.hb-prose blockquote`.
  - Media blocks are `MediaFigure`.

**MediaFigure**:
```html
<figure class="hb-media {hb-hero-media if hero}"><div class="hb-mbox" style="aspect-ratio: W / H">…</div><figcaption>{caption}</figcaption></figure>
```

Inside `.hb-mbox`:
- **`src` present**:
  - `img`/`gif`: `<img src alt={caption} loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain">`.
  - `video`: keep the existing autoplay muted loop video + mute toggle from `StoryMedia`, restyled with `.hb-nb`.
  - When `src` exists, the `.hb-mbox` gets **no dashed border**: add the inline style `border-style: solid; border-color: transparent`.
- **`src` null**: the `img` svg icon. In dev, also `<div class="hb-todo"><b>TODO media</b><br/>{todo}</div>`.
- **Prod**: when `src` is null **and** it is the hero, render nothing at all.

**MediaThumb** (cards):
- Prod with no `src`: render nothing, and the feature card gets `hb-nothumb`.
- Otherwise: `<div class="hb-mbox" style="aspect-ratio:{16 / 10 | 16 / 9}">{img object-fit:cover | svg}</div>`.

"Dev" means `import.meta.env.DEV`. There is no toggle in the product.

**NewTabPage / NotFoundPage**: markup and copy exactly as the mockup's `newTab()` / `notFound()`.
- The big image is the stage's asset: `assets['/_authed/tour/'][stageAsset].src`, passed down as a prop.
- On NotFound it is mirrored with `transform: scaleX(-1)`.
- Speed-dial tiles are `HogLink` to each site home: `<Favicon lg/><span>{name}</span><small>{domain}</small>`.

**Favicon**:
- For `new-tab` or `not-found`: `<span class="hb-fav hb-img {size}"><img src={stage asset} alt=""></span>`.
- Otherwise: `<span class="hb-fav {size}" style="background: var({FAVICON_BG[siteIndex % 4]})" aria-hidden="true">{site.name[0]}</span>`.
- Sizes: none (16px), `hb-md` (24px), `hb-lg` (44px).

### 7.8 Load bar, scroll memory, status bar

- **Load bar**: restart the `hb-go` class on `.hb-loadbar`: remove it, force a reflow (`void el.offsetWidth`), add it.
  - It runs on navigate, back, forward, reload, foreground open, and omnibox commit.
  - It does **not** run on tab activate or background open.
- **Scroll memory**:
  - Before any state change that leaves the current entry (navigate, back, forward, activate, open foreground), call `saveScroll(scroller.scrollTop)`.
  - After the new entry renders, set `scroller.scrollTop = entry.scrollTop`, using `queueMicrotask` or `requestAnimationFrame` once the DOM has updated.
- **StatusBar**:
  - `<div class="hb-status {hb-on}" aria-hidden="true">{text}</div>`.
  - Text is set on HogLink `pointerenter` and cleared on `pointerleave`.
  - Hidden while the pointer is not over a HogLink.

### 7.9 `NativeTooltip` (faux OS `title` tooltip)

- **Do not** use the real `title` attribute on HogLinks: no native tooltip may appear.
- **Arming**: on `pointermove` over a HogLink while no tooltip is visible, (re)start a **1000 ms** timer. The delay constant is `NATIVE_TOOLTIP_DELAY_MS = 1000`.
  - Moving the pointer restarts the timer.
  - Once shown, the tooltip stays where it appeared: it does **not** follow the pointer.
- **Showing**: `<div class="hb-ntip" role="tooltip">{titleOf(to)}</div>`, positioned **absolute inside `.hb-viewport`** at the pointer:
  ```ts
  const r = viewport.getBoundingClientRect()
  const scale = r.width / viewport.offsetWidth // scene is CSS-scaled
  left = (e.clientX - r.left) / scale
  top = (e.clientY - r.top) / scale + 20
  ```
  Clamp it so the tooltip stays inside the viewport. **Override**: in the port, change `.hb-ntip` from `position: fixed` to `position: absolute`.
- **Hiding**: on `pointerleave` of the link, pointerdown, click, wheel/scroll of `.hb-scroller`, and navigation.

### 7.10 Esc handling (critical)

The existing Esc `KeycapButton` registers its hotkey with `capture: true` and fires `onPress` on **keyup**. In-window Esc consumers (omnibox editing, settings menu, tab list) must not close the dialog.

1. `HogBrowser` keeps `let escapeLatched = false`.
2. Every in-window Esc handler (omnibox, settings, tab list) sets `escapeLatched = true` on keydown when it handles Esc.
3. `StageDialog`'s keycap `onPress`:
   ```ts
   if (browser.consumeEscape()) return
   handleClose()
   ```
   `consumeEscape()` returns the latch value and resets it to `false`.
4. A latch older than 500 ms is ignored: store `performance.now()` instead of a boolean.

**Verify manually:**
- Open settings → Esc closes the menu only. Esc again closes the dialog.
- Same for the omnibox.

### 7.12 `HogTerm` — in-window definition popover (replaces `StoryTerm` everywhere inside the browser)

This is a decision added after the first handoff. It overrides the mockup's `.prose .term` + `title` approach.

**File and wiring**:
- New file: `-browser/HogTerm.tsx`.
- `renderStory`/`renderTerms` take a `Term` component parameter. The browser passes `HogTerm`.
- After this change `StoryTerm` has no users. Delete it, together with its `Popover` imports in the tour files.
- Only one HogTerm popover may be open per window at a time, held as `openTermId` in `HogBrowser` context.

**Markup**:
```html
<!-- inline, inside prose or a badge chip -->
<button type="button" class="hb-term" aria-expanded={open} aria-controls="hb-termpop-{stageId}">{text}</button>

<!-- ONE popover element per window, rendered as the last child of .hb-viewport (sibling of .hb-scroller), only while open -->
<div class="hb-termpop" id="hb-termpop-{stageId}" role="tooltip" style="left:{x}px;top:{y}px">{definition}</div>
```

**CSS**: append to `browser.css` verbatim. Do **not** port the mockup's `.prose .term` rule.
```css
.hb-term { display: inline; padding: 0; border: 0; background: none; font: inherit; color: inherit; text-decoration: underline dotted; text-decoration-thickness: 1.5px; text-underline-offset: 4px; cursor: help; }
.hb-term[aria-expanded='true'] { text-decoration-style: solid; }
.hb-termpop { position: absolute; z-index: 25; width: max-content; max-width: min(320px, calc(100% - 24px)); padding: 10px 12px; background: var(--notebook-bg); color: var(--foreground); border: 2px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-md); font-size: 14px; font-weight: 500; line-height: 1.5; text-align: left; animation: hb-menu-in var(--duration-fast) var(--ease-out); }
```

**Positioning**:
- Absolute inside `.hb-viewport`, using the same scale-corrected math as §7.9.
- Anchor to `term.getClientRects()[0]`, i.e. the **first line box**, so terms that wrap across lines still anchor correctly:
  ```ts
  const v = viewport.getBoundingClientRect()
  const scale = v.width / viewport.offsetWidth
  const a = term.getClientRects()[0]
  x = (a.left - v.left) / scale
  y = (a.bottom - v.top) / scale + 6
  ```
- Clamp x so the popover's right edge stays ≥ 12px inside the viewport. If `y + popoverHeight > viewport height - 12`, flip above: `y = (a.top - v.top) / scale - 6 - popoverHeight`.
- Measure `popoverHeight` after mount; render with `visibility:hidden` for one frame if needed.

**Behaviour**:

| Trigger | Result |
|---|---|
| `pointerenter` on term | open after **150 ms** (cancel if the pointer leaves first) |
| `pointerleave` term → not entering popover within **120 ms** | close |
| `pointerenter` popover | keeps it open; `pointerleave` popover → close after 120 ms unless back on the term |
| `click` on term | toggle open immediately (touch/keyboard path) |
| `focus` (keyboard) on term | open; `blur` → close |
| `Esc` while open | close + set the Esc latch (§7.10) + keep focus on the term |
| pointerdown outside term & popover, `.hb-scroller` scroll, any navigation / tab switch | close |

- A term click never triggers HogLink navigation: terms are never inside a HogLink.
- The faux-native tooltip (§7.9) never arms over a `.hb-term`.

**Checklist addition (§10 item 18)**: Hovering "Open Graph meta tags" in Ukraïner shows the in-window popover under the first line of the term. Moving the pointer into the popover keeps it open. Esc closes only the popover. A term near the right edge stays fully inside the window.

### 7.11 Session persistence

- `useBrowserSession` keeps `Map<stageId, BrowserState>` at module scope. Reopening a stage's dialog restores its tabs and histories.
- A full page reload resets everything (nothing is persisted except settings).
- Initial state is one tab on `homeRef(sites)`.

## 8. `StageDialog` rewrite

```tsx
<InteractiveNode.Dialog class="gap-4 p-6" classList={{ 'gap-0 p-3': zoomed() }}>
  <Show when={!zoomed()}>
    <DialogHeader class="shrink-0 flex-row items-center gap-3.5">
      <DialogTitle class="sr-only">{props.title}</DialogTitle>
      {existing 48px stage asset box incl. view-transition-name logic — unchanged}
      <div class="flex flex-col">
        <span class="font-display text-xl leading-[1.1] font-extrabold">{props.title}</span>
        <span class="text-[13px] font-semibold text-muted-foreground tabular-nums">{props.chapterLabel} · {props.periodLabel}</span>
      </div>
      <DialogClose class="ml-auto" render={(p) => <KeycapButton.Keycap size="default" hotkey="Escape" onPress={onEsc} {...p} />} />
    </DialogHeader>
  </Show>
  <HogBrowser … />
</InteractiveNode.Dialog>
```

- `zoomed` is a local signal and resets to `false` when the dialog unmounts.
- When `zoomed`, the header is hidden. Esc must still work: render the keycap visually hidden (`class="sr-only"`) when zoomed instead of unmounting it, so the hotkey stays registered.
- The red light calls the same `handleClose` (no latch check).

## 9. Copy deck (verbatim)

| Where | Text |
|---|---|
| Omnibox placeholder overlay (new tab) | `Search posts or type an address` |
| Omnibox empty | `No post matches “{q}”. Press Enter to go to this address.` |
| Settings header | `Settings` |
| Setting label | `Use sidebar` |
| Setting description | `List every post next to the page.` |
| Sidebar-on tip | `Oooh, so niche.` |
| Yellow light tip | `Nice try` |
| Home hero h1 | `{role} at {name}` |
| Home count | `{n} posts` (`1 post` when n = 1) |
| Home section | `Posts` |
| Masthead nav | `Posts` |
| Reading time | `{n} min read` |
| Pager | `Previous post` / `Next post` |
| Visit | `Visit {hostname}` |
| Live TODO (dev) | `Live link TODO` |
| Was live | `Was live at {display}` |
| Aside headings | `When` / `Built with` / `Numbers` |
| Media TODO (dev) | `TODO media` |
| New tab h1 / p | `Where to next?` / `Pick a site, or type in the address bar to find a post.` |
| 404 h1 / p | `No page at this address` / `Nothing lives at {url}. Check the spelling, or open one of these:` (url in `<b>` mono 14px) |
| Tab titles | `New tab`, `Page not found`, site name, post title |
| ARIA | `Close`, `Minimize`, `Zoom`, `Open tabs`, `Close tab`, `New tab`, `Back`, `Forward`, `Reload`, `Address and search`, `Browser settings`, `Bookmarks`, `All posts`, `Post details`, `More posts` |

## 10. Done = all green

1. `vp install`, then:
   - `vp check`
   - `vp test` (must include your two test files, all passing)
   - `pnpm verify:ds`
   - `vp build`
2. Forbidden-pattern grep. Each command must print nothing:
   ```sh
   rg -n '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' src/routes/_authed/tour/-browser
   rg -n 'oklch\(' src/routes/_authed/tour/-browser          # only allowed inside color-mix(in oklch, …) → pattern below must be empty
   rg -n 'oklch\([0-9]' src/routes/_authed/tour/-browser
   rg -n 'transition(-property)?:\s*all|transition-all' src/routes/_authed/tour
   rg -n 'box-shadow:[^;]*[0-9]px' src/routes/_authed/tour/-browser/browser.css | rg -v 'inset|var\(--shadow' # inset rules from mockup are allowed
   rg -n 'border-radius:[^;]*[0-9]px' src/routes/_authed/tour/-browser/browser.css
   rg -n "font-family" src/routes/_authed/tour/-browser/browser.css | rg -v 'var\(--font-|system-ui'
   rg -n 'createPortal|<Portal|position:\s*fixed' src/routes/_authed/tour/-browser
   rg -n 'title=' src/routes/_authed/tour/-browser/HogLink.tsx
   rg -n 'KeycapTabs|ProjectDossierCard|Stacked layout|createStageOneItems|StoryTerm|StoryMedia' src/routes/_authed/tour
   ```
3. Visual parity check. Run `vp dev`, open `/tour`, open stage 1.
   - Compare against `mockup.html` at the same window width: 1400 vs the browser maximized; 600 via the narrow container.
   - Check every element listed in §7: sizes, borders, radii, shadows, colors, font sizes and weights.
   - Any mismatch is a bug. Fix it.
4. Manual behaviour checklist (do every item, report each as ✅/❌):
   1. Click post card → same tab, load bar runs, back enabled.
   2. Cmd-click post → background tab pops in with favicon pop; active tab unchanged.
   3. Cmd-Shift-click → foreground tab.
   4. Middle-click link → background tab; middle-click tab → closes.
   5. Close last tab → fresh home tab.
   6. 13th tab → strip shakes, nothing opens.
   7. Back/forward restore scroll position.
   8. Hover link → status bar URL; rest 1 s → faux tooltip at pointer; move → no follow; leave → gone.
   9. Omnibox:
      - typing "tune" → TuneView first
      - Enter → navigates
      - `hoglet.dev/xyz` → 404
      - Esc → reverts, dialog stays open
   10. Settings → toggle on → sidebar appears + "Oooh, so niche." 1.6 s; hover row while on → tip; off → never.
   11. Reload app → sidebar setting persisted; tabs reset.
   12. Close dialog and reopen same stage → tabs restored.
   13. Traffic lights: red closes; yellow wobbles + "Nice try"; green hides header & expands window; Esc still closes when zoomed.
   14. Narrow (container < 640px): tab pill + list work; sidebar hidden; aside notes inline.
   15. `prefers-reduced-motion: reduce` → no load bar, no tab/menu animations.
   16. Stages 2–4 open and render through the same browser with their drafting text.
   17. No console errors or warnings.
5. Final report format: the list of files changed, gate outputs (pass/fail), and the checklist with ✅/❌. **Do not** commit.

## 11. Stop conditions

### 11.1 Resolved questions (v1.2)

1. **Rule 2.4 scope.**
   - `HogLink` is mandatory for **content links**: anything rendered as a link inside pages, the masthead, the bookmarks bar, the sidebar, the pager, and speed-dial tiles.
   - **Browser controls** call the state functions directly and are not links: omnibox suggestion rows (`role="option"`), tabs, tab-list rows, `+`, Back, Forward, Reload.
2. **Tab enter classes.**
   - Foreground open: remove `hb-enter` on the tab's `animationend` where `animationName === 'hb-tab-in'`.
   - Background open (`hb-enter hb-bg`): remove both classes on the favicon's `animationend` where `animationName === 'hb-fav-pop'`, so the pop is never cut short.
   - Ignore `animationend` events that bubble from other animations. The CSS stays verbatim.
3. **Stage 2–4 post period.** Every post inherits its site's `period`, i.e. the stage's `period.label ?? String(period.from)`.

4. **Inherited-style parity (v1.3).** Yes: `browser.css` may add **one** scoped base block at the very top, before the ported rules. All selectors are wrapped in `:where()`, so specificity is 0 and every ported rule still wins. It reproduces what the mockup inherits from its `body`/`button, input` rules and UA defaults:
   ```css
   :where(.hb-win) { font-family: var(--font-sans); font-weight: 500; line-height: normal; color: var(--foreground); }
   :where(.hb-win) :where(button, input) { font: inherit; color: inherit; }
   :where(.hb-win) :where(button) { padding: 1px 6px; }   /* UA default the mockup relies on */
   :where(.hb-win) :where(h1, h2, h3, h4, p, figure, blockquote, dl, dd) { /* restore UA margins only if preflight zeroed them AND parity needs it */ }
   ```
   - Fill in only properties a measured parity diff proves are needed. Each added property needs a one-line comment naming the element it fixes.
   - If a ported `hb-` rule still loses to an app rule (e.g. the `Posts` heading at 39px instead of 26px), find the winning selector and report it. Then fix it by raising the specificity of that single `hb-` rule (`.hb-win .hb-h2`). Do not touch app CSS.
   - No new tokens, values or properties beyond what restores mockup parity.
5. **`vp check` formatter.** 191 files were already flagged before this work, so that is pre-existing. The gate becomes: `vp fmt` applied to **changed/added files only**, and `vp check --no-fmt` passes. Do not format untouched files.
6. **Console gate.** The Clerk, Solid and unauthenticated-Convex warnings are pre-existing app noise. The gate becomes: **zero** warnings or errors whose stack originates in `src/routes/_authed/tour/` while you open, use and close the stage dialog.
7. **Fuzzy ranking.** The title-prefix-first ranking is accepted. Keep it, and add a `sites.test.ts` case: `tune` → TuneView first.

### 11.2 Minor-gap rule

For **mechanical, non-visual** gaps (event plumbing, class add/remove timing, data defaults, ARIA wiring), do not stop:
- choose the behaviour that matches the mockup's JS most closely;
- list each such choice under "Assumptions" in your final report.

Stop only for the conditions below.

Stop and ask (do not guess) if:
- A mockup value cannot be expressed with the allowed tokens.
- A Solid/base-ui constraint forces a different DOM than §7.
- Any gate in §10 fails in a way that seems to need a design change.

---

# v2 — Full-viewport in-game browser frame (supersedes §8)

User decision (2026-12-09): remove the dialog wrapper. The browser fills the whole game viewport inside an in-game frame.
- **Desktop**: frame **F1 "Console bezel"**.
- **Compact** (frame narrower than 640px, or "edge" mode): frame **F3m "Built-in"**.

The mockup (`mockup.template.html`, header "Hog browser v2") is the visual truth. Its CSS blocks `Game viewport stand-in`, `Shared bits`, `F1 "Console bezel"`, `F3m "Built-in"` are ported per §6 rules, with the `hb-` prefix and keyframes/containers renamed. The exceptions are in §12.6.

## 12.1 Dialog shell → fullscreen

1. In `src/components/ui/dialog.tsx`, add a variant `scenery-fullscreen`. This is the one allowed `ui/` change: an explicit variant, per DESIGN.md layer rules.
   - `overlay`: identical to `scenery` (`'fixed -inset-100 z-2'`). It keeps the base dim + blur, and that **is** the dim layer. Do not port the mockup's `.scene::before`.
   - `content`: `'h-[calc(100dvh/var(--scale))] w-[calc(100dvw/var(--scale))] gap-0 rounded-none border-0 bg-transparent p-0 shadow-none'`.
2. Let `InteractiveNode.Dialog` accept `variant?: 'scenery' | 'scenery-fullscreen'` (default `'scenery'`). It is registered with the slot. `DialogLayer` passes it to `DialogContent`. Other dialogs are unchanged.
3. Acceptance: the content box exactly equals the scene viewport's rect at scale 1 and at a non-1 `--scale`. Check this in devtools; no 1px gaps or scrollbars.

## 12.2 Structure

```tsx
<InteractiveNode.Dialog variant="scenery-fullscreen">        // StageDialog root
  <DialogTitle class="sr-only">{title}</DialogTitle>
  <div class="hb-scene">                                       // container: hb-scene / inline-size; position: relative; size: 100%
    <div class="hb-frame hb-f1 {hb-edge}" ref={frameRef}>     // absolute, inset per CSS
      <HogBrowser … compact={compact()} stage={{asset, assetAlt, title, chapterLabel, periodLabel}} />
      <Show when={!compact()}>
        <div class="hb-bezel hb-deco">
          <span class="hb-led" aria-hidden="true" />
          <div class="hb-stage-asset" style={viewTransitionNameWhenTransitioning}><img src alt={assetAlt} /></div>
          <div class="hb-stagelbl"><b>{title}</b><span>{chapterLabel} · {periodLabel}</span></div>
          <div class="hb-esc-wrap"><span>Back to the world</span>
            <KeycapButton.Keycap size="sm" hotkey="Escape" onPress={onEsc} />   // existing component, unstyled by us
          </div>
        </div>
      </Show>
      <Show when={compact()}>
        <KeycapButton.Keycap class="sr-only" size="sm" hotkey="Escape" onPress={onEsc} />  // keeps the Esc hotkey; never 2 Escape keycaps mounted at once
      </Show>
    </div>
  </div>
</InteractiveNode.Dialog>
```

- `compact = edge() || frameWidth < 640`. Measure the `.hb-scene` element with a `ResizeObserver`, using unscaled `contentRect.width`.
  - Use JS, **not** CSS container toggling, because exactly one Escape `KeycapButton` may be mounted at any time.
  - Drop the mockup's `@container scene` rule that hides `.bezel` / shows `.stagechip`. Instead apply the compact frame geometry with a class: `.hb-frame.hb-compact { inset: 6px; padding: 3px; border-width: 2px; box-shadow: var(--shadow-sm); }`.
  - `.hb-edge` overrides both.
- The **stage chip** lives in `TabStrip`, rendered only when `compact`. It is the last child of `.hb-strip`, after `.hb-tabpill`:
  ```html
  <div class="hb-stagechip" style="display:flex">
    <button type="button" class="hb-stagebtn" aria-label="{chapterLabel}: {title}, {periodLabel}"><img src={asset} alt="" /></button>
    <button type="button" class="hb-esc hb-exit">Exit</button>
  </div>
  ```
  - `.hb-stagebtn` tap shows `<span class="hb-tip" data-surface="hud">{title} · {periodLabel}</span>` inside it for 1600 ms.
  - `.hb-exit` click → `onCloseRequest()` (the same handleClose).
  - `.hb-esc` here is **our** CSS from the mockup: 32px, `0 3px 0 0` shadow. It is a visual stand-in for the keycap and the one place a keycap-like look is hand-styled. Implement its shadow as `box-shadow: 0 3px 0 0 var(--shadow-color)` (allowed exception).
- The view-transition asset (`TOUR_STAGE_ASSET_TRANSITION_NAME` logic) goes on `.hb-stage-asset` when not compact, and on `.hb-stagebtn` when compact.
- **Removed**: the old `DialogHeader`, the header title/period text, the header keycap, the `zoomed` signal, and the dialog `gap/p-*` classes.

## 12.3 Traffic lights (update to §7.2)

- **Red**: close (unchanged).
- **Green**: toggles `edge` (frameless, edge-to-edge).
  - Edge mode forces `compact`, so the stage chip shows in the strip.
  - `aria-pressed={edge}`, aria-label `Zoom`.
  - It resets to `false` on dialog unmount.
- **Yellow**: unchanged.

## 12.4 Toolbar (update to §7.3)

- The Reload button gets the extra class `hb-reload`.
- Port: `@container hb-win (max-width: 479px) { .hb-nb.hb-reload { display: none; } }`.

## 12.5 Esc

The §7.10 latch is unchanged: `onEsc = () => { if (browser.consumeEscape()) return; handleClose() }`. It applies to whichever Escape keycap is mounted.

## 12.6 Port exceptions

- Do not port the following:
  - `.scene { position: fixed … translate …; width: min(var(--frame)…) }` positioning: `.hb-scene` is `position: relative; width: 100%; height: 100%; container: hb-scene / inline-size; overflow: hidden;`, with **no background** (the game world shows through the overlay).
  - `.scene::before`.
  - The `.esc` rule for the bezel: the real `KeycapButton` renders there.
  - `.dev*`.
- `.hb-stagechip .hb-esc`: port the mockup `.stagechip .esc` + `.esc` declarations merged (32px tall, `0 8px` padding, 12px/700 text, 2px ink border, `--radius-base`, `--notebook-bg`). Use the shadow per §12.2.
- Mockup `#000` literals → `var(--shadow-color)`.

## 12.7 Copy additions

| Where | Text |
|---|---|
| Bezel Esc label | `Back to the world` |
| Bezel subtitle | `{chapterLabel} · {periodLabel}` (e.g. `Stage 1 · 2016–2019`) |
| Compact exit button | `Exit` |
| Compact stage tip | `{title} · {periodLabel}` |
| Compact stage aria-label | `{chapterLabel}: {title}, {periodLabel}` |

## 12.8 Checklist additions (§10)

19. Desktop: the mustard bezel frame fills the viewport with a 16px inset. The bottom bezel shows LED, stage asset, title, subtitle, "Back to the world" + Esc keycap. The game world is dimmed behind it.
20. Below 640px frame width: thin ring (6px inset); no bezel; the stage chip with "Exit" sits at the right end of the tab strip; tapping the stage icon shows the tip; Exit closes; the keyboard Esc still closes. Exactly one Escape keycap is mounted (verify in the DOM).
21. Green light: edge-to-edge, no frame, the chip appears in the strip; toggling it back restores the bezel.
22. Below 480px window width: Reload is hidden.
23. The stage-asset view transition still animates from the world into the bezel (or chip) and back on close.
24. Stages 2–4 show their own title and period in the bezel and chip.

---

# v3 — Close via the red control, square game controls, action tooltips (supersedes the parts of §12 noted below)

User decisions (2026-12-09). The mockup header "Hog browser v3" is the visual truth.

## 13.1 Remove visible Esc / Exit (supersedes §12.2 bezel `.hb-esc-wrap` and the chip's `.hb-exit`)

- **Bezel**: LED, stage asset, then `<div class="hb-stagelbl"><b>{title}</b><span>{periodLabel}</span></div>`. Nothing on the right.
  - Delete `.hb-esc-wrap` and its CSS.
- **Compact stage chip**: only `<button class="hb-stagebtn" aria-label="{title}, {periodLabel}" data-tip="{title} · {periodLabel}">`.
  - Delete `.hb-exit` / `.hb-stagechip .hb-esc` and the `0 3px 0 0` shadow exception.
  - A tap on `.hb-stagebtn` shows its tooltip for 1600 ms (§13.4 `showTip(anchor, text, 1600)`).
- **Closing** the browser is done with the **red window control**, which calls `handleClose` (no latch check).
- The keyboard Esc stays as a silent shortcut:
  - Exactly one `KeycapButton.Keycap hotkey="Escape"` stays mounted with `class="sr-only"` and `tabindex={-1}` in all modes.
  - It keeps the §7.10 latch.
  - Nothing visible.
- **Copy removed**: `Back to the world`, `Exit`, `Stage N` / `chapterLabel` everywhere in the UI. The bezel subtitle and the tip use `periodLabel` only (e.g. `2016–2019`). `chapterLabel` remains a prop but is unused in the browser UI.

## 13.2 Masthead: drop the "Posts" link

`SiteMasthead` = `<header class="hb-mast"><HogLink to={home} class="hb-brand">{Favicon md}{domain}</HogLink></header>`.
- Delete the `<nav>` and its `.hb-mast nav*` CSS rules.

## 13.3 Window controls → square game buttons (supersedes the §7.2 traffic-light markup/CSS)

Markup:
```html
<div class="hb-lights">
  <button type="button" class="hb-light hb-r" aria-label="Close browser" data-tip="Close browser">×</button>
  <button type="button" class="hb-light hb-y" aria-label="Minimize" data-tip="Minimize">–</button>
  <button type="button" class="hb-light hb-g" aria-label="Full screen" aria-pressed={edge} data-tip={edge ? 'Exit full screen' : 'Full screen'}>+</button>
</div>
```

CSS (replaces the old `.lights` / `.light*` rules; port these verbatim from the mockup):
```css
.hb-lights { display: flex; gap: 6px; align-self: center; margin-right: 14px; }
.hb-light { position: relative; width: 20px; height: 20px; padding: 0; display: grid; place-items: center; border: 2px solid var(--border); border-radius: var(--radius-sm); box-shadow: var(--shadow-2xs); color: var(--ph-pure-black); font-size: 13px; font-weight: 800; line-height: 1; cursor: pointer; transition: translate var(--duration-fast) var(--ease-out), box-shadow var(--duration-fast) var(--ease-out); }
.hb-light.hb-r { background: var(--ph-warm-red); } .hb-light.hb-y { background: var(--ph-mustard-yellow); } .hb-light.hb-g { background: var(--ph-soft-green); }
.hb-light:active, .hb-light[aria-pressed='true'] { translate: 1px 1px; box-shadow: none; }
.hb-light.hb-wobble { animation: hb-wobble 320ms var(--ease-in-out); }
```

- The glyphs are always visible: there is no `::after` / `data-glyph` and no hover reveal.
- **Yellow**: wobble + `showTip(button, 'Nice try', 1200)`. This replaces the old in-button `.hb-tip`.

## 13.4 Action tooltips on every control (`data-tip`)

**Rule**: every `<button>` / control in the window chrome has `data-tip`:

| Control | `data-tip` |
|---|---|
| Red / yellow / green | `Close browser` / `Minimize` / `Full screen` ↔ `Exit full screen` |
| Tab (whole tab) | its page title (`titleOf`) |
| Tab × | `Close tab` |
| `+` | `New tab` |
| Tab pill (compact) | `Show all tabs` |
| Back / Forward / Reload | `Back` / `Forward` / `Reload` |
| Settings | `Settings` (button `aria-label` also becomes `Settings`) |
| Stage button (compact) | `{title} · {periodLabel}` |

Not on `HogLink`s: links keep the status bar + faux-native tooltip (§7.8–7.9). Not on the omnibox input or menu rows.

**Engine** — one `ActionTooltip` per frame, in a new file `-browser/ActionTooltip.tsx`. It is event-delegated on `.hb-frame` and mirrors the mockup's `showTip/hideTip`.

- Element: `<div class="hb-ftip" role="tooltip">{text}</div>`, appended as the last child of `.hb-frame`, absolute.
  - The triggering control gets `aria-describedby` pointing at it while shown.
- CSS, verbatim from the mockup `.ftip`:
  - Prefix it as `.hb-ftip`.
  - Replace `--hud`/`--hud-ink` with `data-surface="hud"` + `var(--background)` / `var(--foreground)`.
  - Use the `hb-menu-in` animation.
- Show on `mouseover` after **500 ms** (`ACTION_TOOLTIP_DELAY_MS`), cancelled on leave. On `focusin` it shows immediately, only when `:focus-visible`.
- Hide on `mouseout` (unless a timed hold is active), `pointerdown` (except on yellow / stage button), `focusout`, any navigation or tab switch, and Esc (Esc sets the latch).
- Position: centered under the anchor, 6px gap, clamped 6px inside the frame horizontally. Use the scale-corrected math from §7.9 against `.hb-frame`:
  ```ts
  const scale = frameRect.width / frame.offsetWidth
  x = (anchorRect.left - frameRect.left + anchorRect.width / 2) / scale - tipWidth / 2
  y = (anchorRect.bottom - frameRect.top) / scale + 6
  ```
- `showTip(anchor, text, holdMs?)` is exported for the yellow control and the stage button.
- Only one tooltip is visible at a time across the faux-native tooltip, this one, and the settings "Oooh, so niche." tip:
  - Showing one hides the others.
  - The settings tip keeps its own placement (§7.5).

## 13.5 Checklist (replaces items 19–20 of §12.8, adds 25–28)

19. Desktop bezel: LED, stage asset, title, years only (`2016–2019`). No Esc button, no "Back to the world", no "Stage 1".
20. Compact: thin ring; the stage chip has only the stage icon. Hovering or tapping it shows `The Journey Begins · 2016–2019`.
25. The red square control closes the browser with the stage-asset view transition. The keyboard Esc also closes it, with no visible Esc anywhere (one `sr-only` keycap in the DOM).
26. Window controls are 20px rounded squares with always-visible ×, –, + glyphs. They press down on `:active`, and green stays pressed in full screen.
27. Every control in the table above shows its tooltip after 500 ms of hover, and immediately on keyboard focus. Tooltips are clamped inside the frame. Only one tooltip is ever visible.
28. The masthead shows only the brand; there is no "Posts" link.
