import { HALL_ASSETS, type AssetKey } from "./assets";
import { createAudio } from "./audio";
import { autoCommand, planGoTo, type Auto } from "./autopilot";
import { measureScale, camTarget } from "./camera";
import { COPY, DRUMS, SECRET_IDS } from "./copy";
import { levelA, prepareLevel, type Platform, type Stair, type Thing, type ThingId } from "./level";
import { buildGraph, findNear, platAt as platformAt } from "./nav";
import { createPlayerState, FEET, placePlayer, readInput, step } from "./physics";
import { loadSecrets, pushKonami, saveSecrets } from "./secrets";
import { createTV } from "./tvScreen";
export interface HallRefs {
  root: HTMLElementTagNameMap["div"];
  vp: HTMLElementTagNameMap["div"];
  world: HTMLElementTagNameMap["div"];
  pop: HTMLElementTagNameMap["div"];
  popT: HTMLElementTagNameMap["span"];
  popS: HTMLElementTagNameMap["span"];
  popD: HTMLElementTagNameMap["p"];
  popK: HTMLElementTagNameMap["button"];
  popC: HTMLElementTagNameMap["span"];
  toast: HTMLElementTagNameMap["div"];
  toastT: HTMLElementTagNameMap["b"];
  toastD: HTMLElementTagNameMap["span"];
  pad: HTMLElementTagNameMap["div"];
  secrets: HTMLElementTagNameMap["div"];
  secN: HTMLElementTagNameMap["span"];
  goto: HTMLElementTagNameMap["select"];
  note: HTMLElementTagNameMap["dialog"];
  noteE: HTMLElementTagNameMap["span"];
  noteT: HTMLElementTagNameMap["h2"];
  noteSlots: HTMLElementTagNameMap["div"];
  tvd: HTMLElementTagNameMap["dialog"];
  tvT: HTMLElementTagNameMap["h2"];
  screen: HTMLElementTagNameMap["div"];
  cv: HTMLElementTagNameMap["canvas"];
  tvimg: HTMLElementTagNameMap["img"];
  slotflash: HTMLElementTagNameMap["div"];
  playB: HTMLElementTagNameMap["button"];
  ejectB: HTMLElementTagNameMap["button"];
  fsB: HTMLElementTagNameMap["button"];
  muteB: HTMLElementTagNameMap["button"];
  muteL: HTMLElementTagNameMap["span"];
  tapes: HTMLElementTagNameMap["ol"];
}
declare global {
  interface Window {
    __personal?: ReturnType<typeof createHallEngine>["debug"];
  }
}
export function createHallEngine(refs: HallRefs, options: { onExit(): void }) {
  const { world, vp, pop, root } = refs;
  const controller = new AbortController(),
    { signal } = controller;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let rm = motion.matches,
    paused = false,
    raf = 0;
  motion.addEventListener(
    "change",
    () => {
      rm = motion.matches;
    },
    { signal },
  );
  const L = prepareLevel(levelA()),
    graph = buildGraph(L),
    P = createPlayerState();
  const keys = new Set<string>(),
    pad = new Set<string>(),
    secrets = loadSecrets();
  let near: Thing | null = null,
    auto: Auto | null = null,
    jam = false;
  const cam = { x: 0, y: 0 };
  let S = 1,
    viewW = 1920,
    viewH = 1080;
  const markers: Partial<Record<string, HTMLElement>> = {},
    propEls: Partial<Record<ThingId, HTMLElement>> = {};
  let hog: HTMLElement, kitEl: HTMLElement;
  const sound = createAudio(),
    { audio, sfx, VOICE, blip, noise } = sound;
  const idle = new Image();
  idle.src = HALL_ASSETS.idle.src;
  const spriteInfo: Record<string, { n: number; img?: HTMLImageElement }> & {
    idle: { n: number; img: HTMLImageElement };
  } = { idle: { n: Math.round(HALL_ASSETS.idle.width / HALL_ASSETS.idle.height), img: idle } };
  for (const [key, { src, width, height }] of Object.entries(HALL_ASSETS)) {
    root.style.setProperty("--pp-img-" + key, `url(${src})`);
    if (key !== "idle") spriteInfo[key] = { n: Math.round(width / height) };
  }
  const screen = createTV(refs, sound, spriteInfo, () => rm),
    { tv, tvLoop, tvStop } = screen;
  const platAt = (x: number, y: number, tol = 2) => platformAt(L, x, y, tol);
  function goTo(x: number, plat: Platform, then?: () => void) {
    if (jam || paused) return;
    auto = planGoTo(L, graph, P, x, plat, then);
    if (!auto) toast("Hmm", "No way up there from here.");
  }
  function measure() {
    const r = vp.getBoundingClientRect();
    const measured = measureScale(r.width, r.height);
    if (!measured) return;
    ({ S, viewW, viewH } = measured);
    vp.style.setProperty("--pp-s", String(S));
  }
  function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls: string,
    style?: Record<string, string | number | undefined> | null,
    parent: HTMLElement = world,
  ) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (style) Object.assign(e.style, style);
    parent.appendChild(e);
    return e;
  }
  const px = (n: number) => n + "px";
  function build() {
    world.innerHTML = "";
    world.style.width = px(L.W);
    world.style.height = px(L.H);
    el("div", "pp-wall");
    el("div", "pp-floor", { top: px(L.GY), height: px(L.H - L.GY) });
    el("div", "pp-floor-beam", { top: px(L.GY - 6) });
    const t = el("div", "pp-title", { left: px(L.title.x), top: px(L.title.y) });
    t.innerHTML = `<h1>${L.title.h}</h1><p>${L.title.p}</p>`;
    for (const l of L.labels)
      if (l.t) el("div", "pp-zlabel", { left: px(l.x), top: px(l.y) }).textContent = l.t;
    for (const s of L.spots)
      el("div", "pp-spot", { left: px(s.x), top: px(s.top), height: px(s.h) });
    for (const p of L.posts)
      el("div", "pp-post", { left: px(p.x), top: px(p.top), height: px(p.bottom - p.top) });
    for (const c of L.climbs) {
      const e = el("div", c.look === "wall" ? "pp-climb-wall" : "pp-ladder", {
        left: px(c.x),
        top: px(c.top + (c.look === "wall" ? 40 : 0)),
        width: px(c.w),
        height: px(c.bottom - c.top - (c.look === "wall" ? 40 : 0)),
      });
      if (c.look === "wall") el("span", "pp-tag", null, e).textContent = "Climb ↑";
    }
    for (const st of L.stairs || []) buildStair(st);
    for (const p of L.platforms) {
      if (p.solid) continue;
      const h = p.look === "box" ? L.GY - p.y : undefined;
      el("div", "pp-plat pp-" + p.look, {
        left: px(p.x),
        top: px(p.y),
        width: px(p.w),
        height: h ? px(h) : undefined,
      });
    }
    for (const a of L.amps)
      el("div", "pp-amp", { left: px(a.x), top: px(a.y - a.h), width: px(a.w), height: px(a.h) });

    for (const pr of L.props) {
      const e = el("div", "pp-prop" + (pr.z ? " pp-" + pr.z : ""), {
        left: px(pr.x),
        width: px(pr.w),
      });
      const img = el("img", "", null, e);
      img.src = HALL_ASSETS[pr.k].src;
      img.alt = "";
      img.draggable = false;
      if (pr.tv) {
        e.classList.add("pp-tvprop");
        el("div", "pp-tv-glow", null, e);
      }
      if (pr.hit) {
        e.dataset.hit = pr.hit;
        propEls[pr.hit] = e;
      }
      const asset = HALL_ASSETS[pr.k];
      e.style.top = px(pr.b - asset.height * (pr.w / asset.width));
    }
    buildKit();

    for (const th of L.things) {
      const c = COPY[th.id];
      if (th.pill) {
        const b = el("button", "pp-pill", { left: px(th.x), top: px(th.y - 8) });
        b.type = "button";
        b.dataset.hit = th.id;
        b.textContent = "← " + th.pill;
        b.tabIndex = -1;
      } else if (!("secret" in c)) {
        markers[th.id] = el("div", "pp-marker", { left: px(th.x), top: px(th.y + 12) });
      } else {
        const g = el("div", "pp-glint" + (secrets.has(th.id) ? " pp-found" : ""), {
          left: px(th.x + 40),
          top: px(th.y - 250),
          "--pp-d": (th.x % 7) * 0.5 + "s",
        });
        markers[th.id] = g;
      }
    }
    hog = el("div", "pp-hog");
    fillGoto();
    placePlayer(P, L, L.start.x, L.start.y);
    snapCam();
  }

  function buildStair(st: Stair) {
    const x0 = st.x,
      y0 = st.top,
      x1 = st.foot!,
      y1 = st.bottom,
      len = Math.hypot(x1 - x0, y1 - y0),
      ang = Math.atan2(y1 - y0, x1 - x0);
    // stringer runs under the nosings and lands on the floor just inside the foot
    const sx = x0,
      sy = y0 + 26,
      ex = x1 - 70 * st.dir,
      ey = y1 - 20;
    el("div", "pp-stringer", {
      left: px(sx),
      top: px(sy),
      width: px(Math.hypot(ex - sx, ey - sy)),
      rotate: Math.atan2(ey - sy, ex - sx) + "rad",
    });
    // handrail + balusters, 150px above the nosing line
    const H = 150;
    el("div", "pp-rail", { left: px(x0), top: px(y0 - H), width: px(len), rotate: ang + "rad" });
    for (const t of st.treads!) {
      const bx = t.x + t.w / 2,
        top = y0 - H + (bx - x0) * Math.tan(ang) + 6;
      el("div", "pp-baluster", { left: px(bx - 5), top: px(top), height: px(t.y - top) });
    }
    el("div", "pp-stair-tag", { left: px(x1 + 40), top: px(y1 - 140) }).textContent =
      st.dir > 0 ? "↖ Loft" : "Loft ↗";
  }
  function buildKit() {
    const k = L.kit,
      h = (k.w * 340) / 420;
    const wrap = el("div", "pp-kit", { left: px(k.x), top: px(k.b - h), width: px(k.w) });
    wrap.dataset.hit = "drums";
    const ink = 'stroke="#000" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
    const shell = "oklch(0.642 0.17 39.11)",
      head = "oklch(0.979 0.0123 81.52)",
      brass = "oklch(0.78 0.141 73.61)",
      metal = "oklch(0.46 0 0)";
    wrap.innerHTML = `<svg viewBox="0 0 420 340" aria-hidden="true">
    <g ${ink} fill="none"><path d="M52 70 L60 330 M30 330 L60 300 L90 330"/><path d="M38 160 L38 330 M14 330 L38 306 L62 330"/><path d="M110 210 L104 330 M84 330 L104 312 L124 330"/><path d="M330 260 L320 330 M378 260 L388 330"/></g>
    <g class="pp-pc" data-d="crash"><ellipse cx="52" cy="58" rx="58" ry="14" fill="${brass}" ${ink} transform="rotate(-14 52 58)"/><ellipse cx="52" cy="54" rx="10" ry="4" fill="#000" transform="rotate(-14 52 58)"/></g>
    <g class="pp-pc" data-d="hihat"><ellipse cx="38" cy="156" rx="46" ry="10" fill="${brass}" ${ink}/><ellipse cx="38" cy="144" rx="46" ry="10" fill="${brass}" ${ink}/></g>
    <g class="pp-pc" data-d="floor"><rect x="312" y="176" width="84" height="86" rx="6" fill="${shell}" ${ink}/><ellipse cx="354" cy="176" rx="42" ry="12" fill="${head}" ${ink}/><path d="M318 230 H390" stroke="#000" stroke-width="4"/></g>
    <g class="pp-pc" data-d="kick"><circle cx="210" cy="246" r="88" fill="${shell}" ${ink}/><circle cx="210" cy="246" r="70" fill="${head}" ${ink}/>
      <text x="210" y="240" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="700" font-size="30" fill="#000">[BAND</text>
      <text x="210" y="272" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="700" font-size="30" fill="#000">NAME]</text></g>
    <g class="pp-pc" data-d="snare"><rect x="70" y="190" width="80" height="34" rx="5" fill="${metal}" ${ink}/><ellipse cx="110" cy="190" rx="40" ry="10" fill="${head}" ${ink}/></g>
    <g class="pp-pc" data-d="tom1"><rect x="134" y="104" width="68" height="54" rx="6" fill="${shell}" ${ink}/><ellipse cx="168" cy="104" rx="34" ry="10" fill="${head}" ${ink}/></g>
    <g class="pp-pc" data-d="tom2"><rect x="218" y="104" width="68" height="54" rx="6" fill="${shell}" ${ink}/><ellipse cx="252" cy="104" rx="34" ry="10" fill="${head}" ${ink}/></g>
  </svg>`;
    for (const d of DRUMS) {
      const c = el(
        "span",
        "pp-cap",
        { left: (d.cx / 420) * 100 + "%", top: ((d.cy - 70) / 340) * 100 + "%" },
        wrap,
      );
      c.textContent = d.key;
      c.dataset.cap = d.id;
    }
    kitEl = wrap;
  }
  function snapCam() {
    measure();
    const t = camTarget(P, L, S, viewW, viewH, jam);
    cam.x = t.x;
    cam.y = t.y;
  }

  let anim = 0;
  function render(dt: number) {
    const t = camTarget(P, L, S, viewW, viewH, jam),
      k = rm ? 1 : 1 - Math.exp(-dt * 7);
    cam.x += (t.x - cam.x) * k;
    cam.y += (t.y - cam.y) * k;
    world.style.transform = `translate3d(${(-cam.x * S).toFixed(2)}px, ${(-cam.y * S).toFixed(2)}px, 0) scale(${S})`;
    // sprite
    anim += dt;
    const pre = P.skin;
    let sheet = "idle",
      f = 0;
    if (jam) {
      sheet = "idle";
      f = Math.floor(anim * 12) % (spriteInfo[pre + "idle"]?.n || 1);
    } else if (P.st === "air") {
      sheet = "jump";
      f = P.vy < -500 ? 2 : P.vy < 0 ? 3 : P.vy < 600 ? 4 : 5;
    } else if (P.st === "climb") {
      sheet = "jump";
      f = P.moving ? (Math.floor(anim * 8) % 2 ? 3 : 5) : 4;
    } else if (P.moving) {
      sheet = "walk";
      f = Math.floor(anim * 14) % (spriteInfo[pre + "walk"]?.n || 11);
    } else {
      sheet = "idle";
      f = rm ? 0 : Math.floor(anim * 12) % (spriteInfo[pre + "idle"]?.n || 1);
    }
    const info = spriteInfo[pre + sheet] || spriteInfo[sheet];
    const n = info ? info.n : 1;
    hog.style.backgroundImage = `url(${HALL_ASSETS[(pre + sheet) as AssetKey].src})`;
    hog.style.backgroundSize = `${n * 300}px 300px`;
    hog.style.backgroundPosition = `${-f * 300}px 0`;
    P.ey = rm ? 0 : P.ey * Math.exp(-dt * 22);
    if (Math.abs(P.ey) < 0.5) P.ey = 0;
    let x = P.x,
      y = P.y + P.ey;
    if (jam) {
      x = L.kit.x + L.kit.w * 0.5 + 10;
      y = L.kit.b - 205 + (P.bob || 0);
      P.bob = (P.bob || 0) * 0.8;
    }
    hog.style.left = px(x - 150);
    hog.style.top = px(y - FEET);
    hog.classList.toggle("pp-flip", P.face < 0 && !jam);
    hog.style.zIndex = P.st === "climb" && !jam ? "6" : "5";
  }
  function updatePop() {
    const n = findNear(L, P, jam);
    if (n !== near) {
      if (near && markers[near.id]) markers[near.id]!.classList.remove("pp-near");
      near = n;
      refs.root.querySelectorAll(".pp-near-tv").forEach((e) => e.classList.remove("pp-near-tv"));
      if (n) {
        const c = COPY[n.id];
        refs.popT.textContent = "secret" in c && !secrets.has(n.id) ? "???" : c.title;
        refs.popS.textContent = "secret" in c ? (secrets.has(n.id) ? "found" : "secret") : "";
        refs.popD.textContent = c.desc;
        refs.popC.textContent = c.cta;
        refs.popK.setAttribute("aria-label", c.cta);
        if (markers[n.id]) markers[n.id]!.classList.add("pp-near");
        if (n.id === "tv") propEls.tv?.classList.add("pp-near-tv");
      }
      pop.classList.toggle("pp-show", !!n);
    }
    if (near) {
      const sx = (near.x - cam.x) * S,
        sy = (near.y - 290 - cam.y) * S;
      const vw = vp.clientWidth,
        w = pop.offsetWidth;
      const cx = Math.max(w / 2 + 8, Math.min(vw - w / 2 - 8, sx));
      pop.style.left = px(cx);
      pop.style.top = px(Math.max(pop.offsetHeight + 24, sy));
      pop.style.setProperty("--pp-tail", `${Math.max(20, Math.min(w - 20, w / 2 + sx - cx))}px`);
    }
  }
  function activate(id: ThingId) {
    const c = COPY[id];
    if (!c) return;
    if ("secret" in c) {
      found(id);
      return EGG[id as keyof typeof EGG]();
    }
    if (id === "education" || id === "hobbies") return openNote(id);
    if (id === "tv") return openTV();
    if (id === "drums") return startJam();
    if (id === "door") return options.onExit();
  }
  function found(id: string) {
    if (!secrets.has(id)) {
      secrets.add(id);
      saveSecrets(secrets);
      markers[id]?.classList.add("pp-found");
      updateSecrets(true);
      near = null;
    }
  }
  function updateSecrets(flash = false) {
    refs.secN.textContent = `${secrets.size}/${SECRET_IDS.length}`;
    refs.secrets.classList.toggle("pp-got", secrets.size > 0);
    if (flash && !rm)
      refs.secrets.animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], {
        duration: 360,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    fillGoto();
  }
  let toastT: ReturnType<typeof setTimeout>;
  function toast(t: string, d: string) {
    refs.toastT.textContent = t;
    refs.toastD.textContent = d;
    refs.toast.classList.add("pp-show");
    clearTimeout(toastT);
    toastT = setTimeout(() => refs.toast.classList.remove("pp-show"), 3400);
  }
  const EGG = {
    reader() {
      toast(...COPY.reader.found);
      sfx((a) => blip(a, 660, 0.08));
    },
    conspiracy() {
      toast(...COPY.conspiracy.found);
      sfx((a) => blip(a, 220, 0.2));
    },
    swing() {
      toast(...COPY.swing.found);
      const e = propEls.swing!.querySelector("img")!;
      e.style.transformOrigin = "50% 4%";
      if (!rm)
        e.animate(
          [
            { rotate: "0deg" },
            { rotate: "3deg" },
            { rotate: "-3deg" },
            { rotate: "2deg" },
            { rotate: "-1.5deg" },
            { rotate: "0deg" },
          ],
          { duration: 2400, easing: "ease-in-out" },
        );
    },
    car() {
      toast(...COPY.car.found);
      sfx((a) => {
        blip(a, 440, 0.12, "square", 0.12);
        setTimeout(() => blip(a, 440, 0.22, "square", 0.12), 170);
      });
      if (!rm)
        propEls.car!.animate(
          [
            { translate: "0 0" },
            { translate: "0 -6px", offset: 0.08 },
            { translate: "1400px 0", offset: 0.45 },
            { translate: "-1400px 0", offset: 0.46 },
            { translate: "0 0" },
          ],
          { duration: 3200, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
        );
    },
    hoops() {
      toast(...COPY.hoops.found);
      const p = propEls.hoops!,
        w = p.offsetWidth,
        h = p.offsetHeight;
      const ball = el(
        "div",
        "",
        {
          position: "absolute",
          left: px(w * 0.36),
          top: px(h * 0.22),
          width: "34px",
          height: "34px",
          borderRadius: "50%",
          background: "var(--ph-warm-red)",
          border: "4px solid #000",
          zIndex: 3,
        },
        p,
      );
      if (rm) {
        setTimeout(() => ball.remove(), 600);
        return;
      }
      const dx = w * 0.39,
        bounce = ball.animate(
          [
            { translate: "0 0" },
            { translate: `${dx * 0.5}px -160px`, offset: 0.5 },
            { translate: `${dx}px -40px` },
            { translate: `${dx}px 120px` },
          ],
          { duration: 1100, easing: "linear" },
        );
      bounce.onfinish = () => {
        ball.remove();
        sfx((a) => {
          blip(a, 523, 0.08);
          setTimeout(() => blip(a, 784, 0.14), 90);
        });
      };
    },
    rocket() {
      toast(...COPY.rocket.found);
      sfx((a) => noise(a, 1.4, 600, 0.25, "lowpass"));
      if (!rm)
        propEls.rocket!.animate(
          [
            { translate: "0 0" },
            { translate: "-3px 0", offset: 0.05 },
            { translate: "3px 0", offset: 0.1 },
            { translate: "0 -1800px", offset: 0.5 },
            { translate: "0 -1800px", offset: 0.7 },
            { translate: "0 0" },
          ],
          { duration: 4200, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
        );
    },
    konami() {
      P.skin = P.skin ? "" : "d";
      toast(
        P.skin ? "Dyno mode" : "Hog mode",
        P.skin ? "Rawr. Press the code again to change back." : "Back to spines.",
      );
    },
  };

  /* ---------- notebook dialogs ---------- */
  function openNote(id: "education" | "hobbies") {
    const c = COPY[id];
    refs.noteE.textContent = c.eyebrow;
    refs.noteT.textContent = c.title;
    refs.noteSlots.replaceChildren();
    for (const slot of c.slots) {
      const section = el("section", "pp-slot", null, refs.noteSlots);
      section.dataset.surface = "paper";
      const img = el("img", "", null, section);
      img.src = HALL_ASSETS[slot.img].src;
      img.alt = "";
      img.draggable = false;
      el("h3", "", null, section).textContent = slot.title;
      el("p", "pp-ph", null, section).textContent = slot.prompt;
    }
    keys.clear();
    auto = null;
    refs.note.showModal();
  }
  refs.root
    .querySelectorAll("[data-close]")
    .forEach((b) => b.addEventListener("click", () => b.closest("dialog")!.close()));
  refs.root.querySelectorAll("dialog").forEach((d) => {
    d.addEventListener("click", (e) => {
      if (e.target === d) d.close();
    });
    d.addEventListener("close", () => {
      keys.clear();
      vp.focus({ preventScroll: true });
      if (d === refs.tvd) tvStop();
    });
  });
  let hits = 0,
    lastHit = 0;
  function startJam() {
    jam = true;
    auto = null;
    keys.clear();
    hits = 0;
    refs.root.classList.add("pp-jamming");
    world.classList.add("pp-jam");
    pop.classList.remove("pp-show");
    near = null;
    audio();
  }
  function stopJam() {
    jam = false;
    refs.root.classList.remove("pp-jamming");
    world.classList.remove("pp-jam");
    P.x = L.things.find((t) => t.id === "drums")!.x;
    P.y = L.kit.b;
    P.plat = platAt(P.x, P.y, 4) || P.plat;
    P.st = "ground";
  }
  const KEY2DRUM = Object.fromEntries(DRUMS.map((d) => [d.key.toLowerCase(), d.id]));
  function hit(id: keyof typeof VOICE) {
    sfx((a) => VOICE[id](a, 0));
    const g = kitEl.querySelector(`[data-d="${id}"]`),
      cap = kitEl.querySelector(`[data-cap="${id}"]`);
    if (!rm)
      g!.animate(
        id === "crash" || id === "hihat"
          ? [{ rotate: "0deg" }, { rotate: "-7deg" }, { rotate: "4deg" }, { rotate: "0deg" }]
          : [{ scale: 1 }, { scale: 1.06, offset: 0.25 }, { scale: 1 }],
        { duration: id === "crash" ? 520 : 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    cap!.classList.add("pp-hit");
    setTimeout(() => cap!.classList.remove("pp-hit"), 110);
    P.bob = 8;
    const now = performance.now();
    hits = now - lastHit < 1500 ? hits + 1 : 1;
    lastHit = now;
    if (hits === 24)
      toast("Encore!", "Twenty-four hits without stopping. The neighbours have been notified.");
  }
  function openTV() {
    keys.clear();
    auto = null;
    refs.tvd.showModal();
    tvLoop();
  }
  let kon: string[] = [];
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        paused ||
        root.querySelector("dialog[open]") ||
        (e.target instanceof Element &&
          (e.target as Element).closest<HTMLElement>("input, textarea, select, [contenteditable]"))
      )
        return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const result = pushKonami(kon, k);
      kon = result.buf;
      if (result.hit) {
        found("konami");
        EGG.konami();
        kon = [];
      }
      if (jam) {
        if (k === "Escape") {
          stopJam();
          e.preventDefault();
        } else if (KEY2DRUM[k] && !e.repeat) {
          hit(KEY2DRUM[k]!);
          e.preventDefault();
        }
        return;
      }
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(k)) e.preventDefault();
      if ((k === "e" || k === "Enter") && near && !e.repeat) {
        activate(near.id);
        e.preventDefault();
        return;
      }
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d", "w", "s"].includes(k))
        auto = null;
      keys.add(k);
    },
    { signal },
  );
  window.addEventListener(
    "keyup",
    (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keys.delete(k);
    },
    { signal },
  );
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      pad.clear();
    },
    { signal },
  );

  refs.popK.addEventListener("click", () => near && activate(near.id));
  // touch pad: hold to move
  refs.pad.addEventListener("pointerdown", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-k]");
    if (!b) return;
    e.preventDefault();
    auto = null;
    const k = b.dataset.k!;
    b.classList.add("pp-down");
    if (k === "e") {
      if (near) activate(near.id);
    } else {
      pad.add(k);
      if (k === "up") keys.add(" ");
    }
    const up = () => {
      pad.delete(k);
      if (k === "up") keys.delete(" ");
      b.classList.remove("pp-down");
    };
    b.addEventListener("pointerup", up, { once: true });
    b.addEventListener("pointercancel", up, { once: true });
    b.addEventListener("pointerleave", up, { once: true });
  });
  // click / tap in the world
  vp.addEventListener("pointerdown", (e) => {
    if ((e.target as Element).closest<HTMLElement>(".pp-pop, .pp-pad, .pp-toast")) return;
    vp.focus({ preventScroll: true });
    const r = vp.getBoundingClientRect(),
      wx = (e.clientX - r.left) / S + cam.x,
      wy = (e.clientY - r.top) / S + cam.y;
    if (jam) {
      const g = (e.target as Element).closest<HTMLElement>("[data-d]");
      if (g) hit(g.dataset.d as keyof typeof VOICE);
      else if (!(e.target as Element).closest<HTMLElement>(".pp-kit")) stopJam();
      return;
    }
    const h = (e.target as Element).closest<HTMLElement>("[data-hit]");
    if (h) {
      const th = L.things.find((t) => t.id === h.dataset.hit)!;
      if (near && near.id === th.id) return activate(th.id);
      return goTo(th.x, platAt(th.x, th.y, 4) || L.platforms[0]!);
    }
    const cands = L.platforms
      .filter((p) => wx >= p.x && wx <= p.x + p.w && p.y >= wy - 80)
      .sort((a, b) => a.y - b.y);
    goTo(Math.max(80, Math.min(L.W - 80, wx)), cands[0] || L.platforms[0]!);
  });
  function fillGoto() {
    if (!L) return;
    const opts = L.things.filter(
      (t) => t.id !== "door" && (!("secret" in COPY[t.id]) || secrets.has(t.id)),
    );
    refs.goto.innerHTML =
      '<option value="">Walk to…</option>' +
      opts.map((t) => `<option value="${t.id}">${COPY[t.id].title}</option>`).join("");
  }
  refs.goto.addEventListener("change", () => {
    const th = L.things.find((t) => t.id === refs.goto.value);
    refs.goto.value = "";
    if (th) {
      vp.focus({ preventScroll: true });
      goTo(th.x, platAt(th.x, th.y, 4) || L.platforms[0]!);
    }
  });
  function onClimbStart() {
    /* belayer cheer once per visit */ if (!P.cheered) {
      P.cheered = true;
      toast("On belay!", "Hold ↑ to climb, ↓ to come down, Space to let go.");
    }
  }
  let last = 0;
  function frame(now: number) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000);
    last = now;
    if (paused) return;
    if (auto) {
      const result = autoCommand(auto, P, dt);
      auto = result.auto;
      result.then?.();
    }
    step(P, L, readInput(keys, pad, auto), dt, { jam, auto: !!auto, onClimbStart });
    render(dt);
    updatePop();
    raf = requestAnimationFrame(frame);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(vp);
  build();
  updateSecrets();
  raf = requestAnimationFrame(frame);
  const debug = {
    get auto() {
      return auto;
    },
    P,
    get L() {
      return L;
    },
    cam,
    keys,
    goTo,
    platAt,
    activate,
    get near() {
      return near;
    },
    get jam() {
      return jam;
    },
    secrets,
    tv,
  };
  if (import.meta.env.DEV) window.__personal = debug;
  function pause() {
    paused = true;
    cancelAnimationFrame(raf);
    controller.abort();
    screen.destroy();
    root.inert = true;
  }
  return {
    debug,
    pause,
    destroy() {
      pause();
      observer.disconnect();
      clearTimeout(toastT);
      sound.close();
      if (import.meta.env.DEV && window.__personal === debug) delete window.__personal;
    },
  };
}
