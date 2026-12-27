# The phone (iHog): what is decided

Status: **built, 2026-12-24.** Checks: `check-*.mjs`, pictures in `verification/`. Still open: artwork for the frame, the small phone and the logo.

**A picked on 2026-12-23** (the phone lies over the street, the camera makes room). B and C are out. Built straight into the app, without a spec. The tree before the phone, with the uncommitted work of other threads: `git diff a62918531f2c` shows only what came after.

- **Mockup:** `mockup.html` (built by `build-mockup.py` from `mockup.template.html`). Checks: `check.mjs` (runs `verify.mjs`, `bar.mjs` and `crawl.mjs`), pictures: `shots.mjs`.
- **Open:** Tab when nothing has the focus, `P` toggles, Esc goes back and then closes. A phone peeks out of the bottom right corner in every scene and carries the count of new messages.
- **Keys:** while it is open, WASD and the arrows move around the phone and the hog stands still. `E` opens. Letters are letters while somebody types.
- **Only home of the controls:** the signs in the shop window and the three pills of the console go away. The console gets one Phone button.
- **Apps:** Chats, Browser, Ping me, Account / Sign in, Map, Sound, Engine (admins on desktop). Voiceover stays hidden until there are recordings.
- **Chats and calls:** in the phone. A button opens them in the old window ("classic"), wide screens only. A call has full screen too. Closing the phone shrinks a call to a strip in the corner.
- **Classic windows and the open phone:** windows step aside and stay next to the phone. Where you put them is remembered.
- **New message:** a card for 5 seconds, beside the corner phone or on top of the open one. A click opens the chat.
- **Tall screens:** the phone is the whole screen.
- **QR:** on the sign of stages 1 to 4, next to the years and over the two drawn lines. Only for show. `E` scans: site on the phone, a button makes it the full-screen browser of today. Stage 5 stays.
- **Sound:** a real switch, off at first.
- **On the hog:** one small phone at the paw for all skins, other players see it. The artwork (small phone, big frame, logo) comes from the user.
- **Models:** iHog is the default. Hog Phone, Post Phone and Hawk Phone exist as looks. Each player gets a stored model like the hat. Random models or a wardrobe item come later.

Assumed, not asked: `M` opens the Map app and replaces the map chip; a click on the street closes the phone; the hog steps aside to scan; it reopens where you left it; the home key on the home screen closes it; an incoming call starts on Accept.

Baseline before the first app edit, 2026-12-24 02:25: `git diff b57bd3c9d98a`.
