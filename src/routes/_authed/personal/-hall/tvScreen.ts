import { HALL_ASSETS, type AssetKey } from "./assets";
import { TAPES } from "./copy";
import type { HallRefs } from "./engine";
import type { createAudio } from "./audio";
export function createTV(
  refs: HallRefs,
  sound: ReturnType<typeof createAudio>,
  spriteInfo: { idle: { n: number; img: HTMLImageElement } },
  reduced: () => boolean,
) {
  let stopped = false;
  const { VOICE, sfx, noise } = sound;
  const px = (n: number) => n + "px";
  const TAPE_DRAW = [drawLive, drawStudio, drawDrumCam, drawRehearsal, drawBloopers];
  refs.tvimg.src = HALL_ASSETS.tv.src;
  refs.tapes.innerHTML = TAPES.map(
    (tp, i) =>
      `<li><button class="pp-tape" type="button" data-tape="${i}"><img src="${HALL_ASSETS[`tape${i}` as AssetKey].src}" alt="" /><span><b>${tp.t}</b><small>${tp.s}</small></span><span class="pp-keycap">${i + 1}</span></button></li>`,
  ).join("");
  const cv = refs.cv,
    cx = cv.getContext("2d")!;
  const tv = {
    tape: -1,
    playing: false,
    t: 0,
    raf: 0,
    muted: false,
    static: 0,
    nextBeat: 0,
    beatN: 0,
  };
  function tvStop() {
    cancelAnimationFrame(tv.raf);
    tv.raf = 0;
    tv.playing = false;
  }
  function insertTape(i: number) {
    const btn = refs.root.querySelector(`[data-tape="${i}"]`)!,
      img = btn.querySelector("img")!;
    refs.root.querySelectorAll(".pp-tape").forEach((b) => b.removeAttribute("aria-current"));
    btn.setAttribute("aria-current", "true");
    const go = () => {
      tv.tape = i;
      tv.t = 0;
      tv.playing = true;
      tv.static = 0.45;
      tv.beatN = 0;
      tv.nextBeat = 0;
      refs.slotflash.classList.remove("pp-on");
      void refs.slotflash.offsetWidth;
      refs.slotflash.classList.add("pp-on");
      sfx((a) => noise(a, 0.12, 900, 0.2, "bandpass"));
      if (!tv.raf) tvLoop();
    };
    if (reduced() || matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    const a = img.getBoundingClientRect(),
      b = refs.slotflash.getBoundingClientRect();
    const f = document.createElement("img");
    f.src = img.src;
    f.className = "pp-flytape";
    Object.assign(f.style, { left: px(a.left), top: px(a.top), width: px(a.width) });
    refs.tvd.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2),
      dy = b.top + b.height / 2 - (a.top + a.height / 2),
      s = b.width / a.width;
    f.animate(
      [
        { translate: "0 0", scale: 1, opacity: 1 },
        { translate: `${dx}px ${dy}px`, scale: s, opacity: 1, offset: 0.8 },
        { translate: `${dx}px ${dy + 10}px`, scale: s * 0.96, opacity: 0 },
      ],
      { duration: 420, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
    ).onfinish = () => {
      f.remove();
      if (refs.tvd.open && !stopped) go();
    };
  }
  refs.tapes.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-tape]");
    if (b) insertTape(+b.dataset.tape!);
  });
  refs.playB.onclick = () => {
    if (tv.tape >= 0) tv.playing = !tv.playing;
  };
  refs.ejectB.onclick = () => {
    tv.tape = -1;
    tv.playing = false;
    refs.root.querySelectorAll(".pp-tape").forEach((b) => b.removeAttribute("aria-current"));
    sfx((a) => noise(a, 0.1, 600, 0.2, "bandpass"));
  };
  refs.fsB.onclick = () => {
    const s = refs.screen;
    document.fullscreenElement
      ? document.exitFullscreen()
      : (
          s.requestFullscreen ||
          (s as HTMLElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen
        )?.call(s);
  };
  refs.muteB.onclick = () => {
    tv.muted = !tv.muted;
    refs.muteL.textContent = tv.muted ? "Sound off" : "Sound on";
  };
  refs.tvd.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k >= "1" && k <= "5") insertTape(+k - 1);
    else if (k === "p") refs.playB.click();
    else if (k === "x") refs.ejectB.click();
    else if (k === "f") refs.fsB.click();
    else if (k === "m") refs.muteB.click();
  });

  let tvLast = 0;
  function tvLoop(now = performance.now()) {
    const dt = Math.min(0.05, (now - (tvLast || now)) / 1000);
    tvLast = now;
    if (tv.playing) tv.t += dt;
    tv.static = Math.max(0, tv.static - dt);
    drawTV(dt);
    const AC = sound.context;
    // tapes with a beat play a soft groove through the drum synth (120 bpm)
    if (tv.playing && TAPES[tv.tape]?.beat && !tv.muted && AC) {
      const step = 0.25 * 0.5; // 8ths @120
      while (tv.nextBeat <= tv.t + 0.1) {
        const n = tv.beatN++,
          at = Math.max(0, tv.nextBeat - tv.t);
        if (n % 8 === 0 || n % 8 === 5) VOICE.kick(AC, at, 0.45);
        if (n % 8 === 2 || n % 8 === 6) VOICE.snare(AC, at, 0.4);
        VOICE.hihat(AC, at, 0.3);
        tv.nextBeat += step;
      }
    }
    tv.raf = refs.tvd.open ? requestAnimationFrame(tvLoop) : 0;
  }
  const C = {
    ink: "#000",
    paper: "oklch(0.979 0.0123 81.52)",
    mustard: "oklch(0.78 0.141 73.61)",
    red: "oklch(0.642 0.17 39.11)",
    blue: "oklch(0.662 0.13 256.35)",
    dblue: "oklch(0.481 0.096 252.15)",
    green: "oklch(0.723 0.115 130.3)",
    beige: "oklch(0.905 0.066 67.56)",
    hud: "oklch(0.207 0.01 285.49)",
  };
  function beat(t: number, bpm = 120) {
    const p = ((t * bpm) / 60) % 1;
    return Math.exp(-p * 6);
  }
  function drawLive(t: number) {
    cx.fillStyle = "#0b0b12";
    cx.fillRect(0, 0, 320, 240);
    for (let i = 0; i < 3; i++) {
      const a = Math.sin(t * 0.9 + i * 2) * 0.5;
      cx.save();
      cx.translate(80 + i * 80, 0);
      cx.rotate(a);
      cx.fillStyle = [C.mustard, C.red, C.blue][i]!;
      cx.globalAlpha = 0.28;
      cx.beginPath();
      cx.moveTo(-6, 0);
      cx.lineTo(6, 0);
      cx.lineTo(60, 240);
      cx.lineTo(-60, 240);
      cx.fill();
      cx.restore();
    }
    cx.globalAlpha = 1;
    const b = beat(t);
    cx.fillStyle = C.hud;
    cx.fillRect(0, 170, 320, 70);
    for (let i = 0; i < 3; i++) {
      const x = 90 + i * 70,
        y = 128 - (i === 1 ? b * 8 : b * 4);
      cx.fillStyle = "#000";
      cx.beginPath();
      cx.arc(x, y, 12, 0, 7);
      cx.fill();
      cx.fillRect(x - 14, y + 10, 28, 44);
    }
    for (let i = 0; i < 16; i++) {
      const x = i * 21 + 6,
        y = 216 - beat(t + i * 0.07) * 10;
      cx.fillStyle = "#000";
      cx.beginPath();
      cx.arc(x, y, 10, 0, 7);
      cx.fill();
    }
    label("[BAND VIDEO — EMBED HERE]");
  }
  function drawStudio(t: number) {
    cx.fillStyle = C.dblue;
    cx.fillRect(0, 0, 320, 240);
    for (let i = 0; i < 40; i++) {
      const h = 10 + Math.abs(Math.sin(t * 3 + i * 0.5) * Math.sin(t * 1.3 + i * 0.21)) * 90;
      cx.fillStyle = i / 40 < (t % 30) / 30 ? C.mustard : C.beige;
      cx.fillRect(10 + i * 7.5, 140 - h / 2, 5, h);
    }
    cx.fillStyle = C.paper;
    cx.font = "700 22px Grandstander, sans-serif";
    cx.textAlign = "center";
    cx.fillText("[TRACK TITLE]", 160, 60);
    cx.font = '500 12px "Space Grotesk", sans-serif';
    cx.fillText("[artist · credits · year]", 160, 80);
    cx.textAlign = "start";
    label("[AUDIO EMBED HERE]");
  }
  function drawDrumCam(t: number) {
    cx.fillStyle = "#2a2018";
    cx.fillRect(0, 0, 320, 240);
    const pat: [number, number, number, number][] = [
      [160, 140, 50, 0],
      [100, 150, 26, 2],
      [200, 90, 22, 3],
      [130, 90, 22, 1],
      [240, 160, 30, 6],
      [70, 90, 28, 4],
    ];
    for (const [x, y, r, o] of pat) {
      const b = beat(t * 2 + o * 0.125, 120);
      cx.fillStyle = C.paper;
      cx.strokeStyle = "#000";
      cx.lineWidth = 4;
      cx.beginPath();
      cx.arc(x, y, r * (1 + b * 0.12), 0, 7);
      cx.fill();
      cx.stroke();
      cx.fillStyle = C.red;
      cx.globalAlpha = b * 0.6;
      cx.fill();
      cx.globalAlpha = 1;
    }
    label("[DRUM FOOTAGE — EMBED HERE]");
  }
  function drawRehearsal(t: number) {
    const sx = Math.sin(t * 7) * 3,
      sy = Math.cos(t * 5) * 2;
    cx.fillStyle = C.beige;
    cx.fillRect(0, 0, 320, 240);
    cx.save();
    cx.translate(sx, sy);
    cx.fillStyle = C.red;
    cx.fillRect(20, 60, 90, 120);
    cx.fillStyle = C.green;
    cx.fillRect(130, 90, 70, 90);
    cx.fillStyle = C.blue;
    cx.fillRect(220, 40, 80, 140);
    cx.strokeStyle = "#000";
    cx.lineWidth = 4;
    [
      [20, 60, 90, 120],
      [130, 90, 70, 90],
      [220, 40, 80, 140],
    ].forEach((r) => cx.strokeRect(r[0]!, r[1]!, r[2]!, r[3]!));
    cx.restore();
    if (Math.floor(t * 2) % 2) {
      cx.fillStyle = C.red;
      cx.beginPath();
      cx.arc(290, 22, 6, 0, 7);
      cx.fill();
      cx.fillStyle = "#fff";
      cx.font = "700 12px ui-monospace, monospace";
      cx.fillText("REC", 252, 26);
    }
    label("[REHEARSAL CLIP — EMBED HERE]");
  }
  const blo = { x: 40, y: 40, vx: 70, vy: 55, c: 0 };
  function drawBloopers(t: number, dt: number) {
    cx.fillStyle = [C.dblue, C.red, C.green, C.mustard][blo.c % 4]!;
    cx.fillRect(0, 0, 320, 240);
    blo.x += blo.vx * dt;
    blo.y += blo.vy * dt;
    if (blo.x < 0 || blo.x > 240) {
      blo.vx *= -1;
      blo.c++;
      blo.x = Math.max(0, Math.min(240, blo.x));
    }
    if (blo.y < 0 || blo.y > 150) {
      blo.vy *= -1;
      blo.c++;
      blo.y = Math.max(0, Math.min(150, blo.y));
    }
    const s = spriteInfo.idle;
    if (s.img.complete && s.img.naturalWidth) {
      cx.imageSmoothingEnabled = false;
      cx.drawImage(s.img, (Math.floor(t * 12) % s.n) * 80, 0, 80, 80, blo.x, blo.y, 80, 80);
    }
    label("[BLOOPER REEL — EMBED HERE]");
  }
  function label(s: string) {
    cx.fillStyle = "#000a";
    cx.fillRect(0, 222, 320, 18);
    cx.fillStyle = "#fff";
    cx.font = "600 10px ui-monospace, monospace";
    cx.fillText(s, 6, 234);
  }
  function drawTV(dt: number) {
    if (tv.tape < 0) {
      cx.fillStyle = "#1d39c4";
      cx.fillStyle = C.dblue;
      cx.fillRect(0, 0, 320, 240);
      cx.fillStyle = "#fff";
      cx.font = "700 18px ui-monospace, monospace";
      cx.fillText("VIDEO 1", 16, 30);
      cx.font = "600 12px ui-monospace, monospace";
      cx.fillText("NO TAPE — PICK ONE FROM THE SHELF", 16, 210);
    } else {
      TAPE_DRAW[tv.tape]!(tv.t, tv.playing ? dt : 0);
      cx.fillStyle = "#fff";
      cx.font = "700 14px ui-monospace, monospace";
      if (tv.t < 2.5 || !tv.playing) cx.fillText(tv.playing ? "PLAY ▶" : "PAUSE ❚❚", 14, 24);
      const s = Math.floor(tv.t);
      cx.font = "600 12px ui-monospace, monospace";
      cx.fillText(
        `SP 0:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`,
        228,
        24,
      );
    }
    // VHS: scanlines + tracking band + static on insert
    cx.fillStyle = "#0002";
    for (let y = 0; y < 240; y += 3) cx.fillRect(0, y, 320, 1);
    const band = ((performance.now() / 18) % 300) - 30;
    cx.fillStyle = "#ffffff12";
    cx.fillRect(0, band, 320, 10);
    if (tv.static > 0) {
      const id = cx.getImageData(0, 0, 320, 240);
      for (let i = 0; i < id.data.length; i += 4) {
        const v = Math.random() * 255;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      }
      cx.putImageData(id, 0, 0);
    }
  }
  return {
    tv,
    tvStop,
    tvLoop,
    destroy() {
      stopped = true;
      tvStop();
    },
  };
}
