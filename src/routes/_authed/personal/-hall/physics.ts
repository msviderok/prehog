import type { Climb, Platform, Level } from "./level";
import type { Auto, Command } from "./autopilot";
import { platAt, climbAt } from "./nav";
export const VIEW_H = 1080,
  FEET = 272;
export const SPEED = 820,
  CLIMB = 520,
  G = 3400,
  JUMP = 1400,
  STEP = 92,
  HALF = 50;
export function createPlayerState() {
  return {
    ey: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    st: "ground" as "ground" | "air" | "climb",
    plat: null as Platform | null,
    face: 1,
    t: 0,
    coyote: 0,
    buf: 0,
    ignore: null as Platform | null,
    ignoreT: 0,
    climb: null as Climb | null,
    moving: false,
    climbCool: 0,
    landT: 0,
    jumpLatch: false,
    upHeld: false,
    bob: 0,
    cheered: false,
    skin: "",
  };
}
export type Player = ReturnType<typeof createPlayerState>;
export function placePlayer(P: Player, L: Level, x: number, y: number) {
  P.x = x;
  P.y = y;
  P.ey = 0;
  P.vx = P.vy = 0;
  P.st = "ground";
  P.plat = platAt(L, x, y) || L.platforms[0]!;
  P.climb = null;
}
export function readInput(keys: Set<string>, pad: Set<string>, auto: Auto | null) {
  const k = (...a: string[]) => a.some((x) => keys.has(x));
  let l = k("ArrowLeft", "a") || pad.has("left"),
    r = k("ArrowRight", "d") || pad.has("right");
  let u = k("ArrowUp", "w") || pad.has("up"),
    d = k("ArrowDown", "s") || pad.has("down");
  let j = k(" ");
  let stay = d; // ↓ held while walking = stay on this floor (duck under stairs)
  if (auto) {
    const a = auto.cmd;
    l = !!a.l;
    r = !!a.r;
    u = !!a.u;
    d = !!a.d;
    j = !!a.j;
    stay = !!a.stay;
  }
  return { l, r, u, d, j, stay };
}
export function step(
  P: Player,
  L: Level,
  inp: Command,
  dt: number,
  { jam, auto, onClimbStart }: { jam: boolean; auto: boolean; onClimbStart(): void },
) {
  if (jam) return;
  const jp = inp.j && !P.jumpLatch;
  P.jumpLatch = !!inp.j;
  if (jp) P.buf = 0.12;
  else P.buf = Math.max(0, P.buf - dt);
  P.ignoreT = Math.max(0, P.ignoreT - dt);
  if (P.ignoreT === 0) P.ignore = null;

  if (P.st === "climb") {
    const c = P.climb!;
    const dy = (inp.d ? 1 : 0) - (inp.u ? 1 : 0),
      dx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    P.y += dy * CLIMB * dt;
    P.x = Math.min(c.x + c.w - 30, Math.max(c.x + 30, P.x + dx * CLIMB * 0.5 * dt));
    if (dx) P.face = dx;
    P.moving = !!(dy || dx);
    if (P.y <= c.top) {
      P.y = c.top;
      P.st = "ground";
      P.plat = platAt(L, P.x, c.top, 4) || platAt(L, c.x + c.w / 2, c.top, 4)!;
      P.climb = null;
      P.climbCool = 0.25;
    } else if (P.y >= c.bottom) {
      P.y = c.bottom;
      P.st = "ground";
      P.plat = platAt(L, P.x, c.bottom, 4) || L.platforms[0]!;
      P.climb = null;
      P.climbCool = 0.25;
    }
    if (P.buf > 0 && P.st === "climb") {
      P.st = "air";
      P.vy = -JUMP * 0.6;
      P.climb = null;
      P.buf = 0;
    }
    return;
  }
  P.climbCool = Math.max(0, (P.climbCool || 0) - dt);

  const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  P.vx = dir * SPEED;
  if (dir) P.face = dir;
  P.moving = !!dir;

  if (P.st === "ground") {
    // start climbing: up from the bottom, or down from the top
    const c = climbAt(L, P.x, P.y);
    if (c && P.climbCool === 0) {
      if (inp.u && P.y > c.top + 4) {
        P.st = "climb";
        P.climb = c;
        P.y -= 2;
        onClimbStart();
        return;
      }
      if (inp.d && P.y < c.bottom - 4) {
        P.st = "climb";
        P.climb = c;
        P.y += 4;
        return;
      }
    }
    if (inp.d && !P.plat!.solid && !(c && P.y < c.bottom - 4)) {
      P.st = "air";
      P.ignore = P.plat;
      P.ignoreT = 0.25;
      P.vy = 0;
    } else if (P.buf > 0 || (inp.u && !c && !auto && !P.upHeld)) {
      if (P.buf > 0 || inp.u) {
        P.vy = -JUMP;
        P.st = "air";
        P.buf = 0;
        if (inp.u) P.upHeld = true;
      }
    }
  }
  if (!inp.u) P.upHeld = false;

  const nx = Math.min(L.W - 60, Math.max(60, P.x + P.vx * dt));
  if (P.st === "ground") {
    // auto step-up: boxes always; stair treads only when walking the stair's up direction (else you pass under)
    const up =
      dir &&
      L.platforms.find(
        (q) =>
          q !== P.plat &&
          !q.solid &&
          q.y < P.y &&
          P.y - q.y <= STEP &&
          nx >= q.x &&
          nx <= q.x + q.w &&
          canStepUp(P, q, dir, inp),
      );
    if (up) {
      P.ey += P.y - up.y;
      P.y = up.y;
      P.plat = up;
    }
    P.x = nx;
    if (!(P.x >= P.plat!.x - 2 && P.x <= P.plat!.x + P.plat!.w + 2)) {
      const same = platAt(L, P.x, P.y, 2);
      // auto step-down onto anything within one step (stairs, riser edge) instead of a hop
      const down =
        !same &&
        L.platforms
          .filter((q) => q.y > P.y && q.y - P.y <= STEP && P.x >= q.x && P.x <= q.x + q.w)
          .sort((a, b) => a.y - b.y)[0];
      if (same) P.plat = same;
      else if (down) {
        P.ey += P.y - down.y;
        P.y = down.y;
        P.plat = down;
      } else {
        P.st = "air";
        P.vy = 0;
        P.coyote = 0.08;
      }
    }
  } else if (P.st === "air") {
    P.x = nx;
    if (P.coyote > 0) {
      P.coyote -= dt;
      if (P.buf > 0) {
        P.vy = -JUMP;
        P.buf = 0;
        P.coyote = 0;
      }
    }
    const prev = P.y;
    P.vy = Math.min(P.vy + G * dt, 2600);
    P.y += P.vy * dt;
    // grab a climb zone mid-air when holding up
    const c = climbAt(L, P.x, P.y);
    if (c && inp.u && P.y > c.top + 10 && P.y < c.bottom) {
      P.st = "climb";
      P.climb = c;
      P.vy = 0;
      return;
    }
    if (P.vy >= 0) {
      let land = null;
      for (const q of L.platforms) {
        if (q === P.ignore) continue;
        if (prev <= q.y + 1 && P.y >= q.y && P.x >= q.x && P.x <= q.x + q.w) {
          if (!land || q.y < land.y) land = q;
        }
      }
      if (land) {
        P.y = land.y;
        P.vy = 0;
        P.st = "ground";
        P.plat = land;
        P.landT = 0.12;
      }
    }
    if (P.y > L.H) placePlayer(P, L, L.start.x, L.start.y);
  }
}

export function canStepUp(P: Player, q: Platform, dir: number, inp: Command) {
  if (q.look === "box") return true;
  const st = q.stair || P.plat!.stair;
  if (!st) return false;
  if (P.plat!.solid && inp.stay) return false; // ↓ held on the floor: walk under
  // only move one link up the chain, in the stair's up direction
  const i = st.chain!.indexOf(P.plat!),
    j = st.chain!.indexOf(q);
  return i >= 0 && j === i - 1 && dir === -st.dir;
}
