import type { Level, Platform } from "./level";
import { SPEED, type Player } from "./physics";
import { platAt, route, type Edge } from "./nav";
export type Command = Partial<Record<"l" | "r" | "u" | "d" | "j" | "stay", boolean | number>>;
type Move =
  | Edge
  | { type: "finishUp" | "finishDown" }
  | { type: "walkTo"; x: number; stay: boolean; stair?: false };
export interface Auto {
  steps: Move[];
  i: number;
  then?: () => void;
  t: number;
  cmd: Command;
}
export function planGoTo(
  L: Level,
  graph: Edge[],
  P: Player,
  x: number,
  plat: Platform,
  then?: () => void,
): Auto | null {
  let start = P.plat!;
  const steps: Move[] = [];
  if (P.st === "climb") {
    const up = Math.abs(plat.y - P.climb!.top) < Math.abs(plat.y - P.climb!.bottom);
    steps.push({ type: up ? "finishUp" : "finishDown" });
    start =
      platAt(L, P.climb!.x + P.climb!.w / 2, up ? P.climb!.top : P.climb!.bottom, 4) ||
      L.platforms[0]!;
  }
  const r = route(L, graph, start, plat, P.st === "climb" ? P.climb!.x + P.climb!.w / 2 : P.x, x);
  if (!r) return null;
  for (const e of r) {
    steps.push({ type: "walkTo", x: e.x, stay: !e.stair });
    steps.push(e);
  }
  // Keep long floor walks within the six-second safety limit per leg.
  if (r.length === 0 && Math.abs(x - P.x) > SPEED * 6) {
    steps.push({ type: "walkTo", x: (P.x + x) / 2, stay: true });
  }
  steps.push({ type: "walkTo", x, stay: true });
  return { cmd: {}, steps, i: 0, then, t: 0 };
}
export function autoCommand(auto: Auto, P: Player, dt: number) {
  let active: Auto | null = auto,
    then: (() => void) | undefined;
  function advance() {
    const s = auto.steps[auto.i];
    auto.t += dt;
    const next = () => {
      auto.i++;
      auto.t = 0;
      auto.cmd = {};
      if (auto.i >= auto.steps.length) {
        then = auto.then;
        active = null;
      }
    };
    if (!s) return next();
    if (auto.t > 6) {
      active = null;
      return;
    } // safety
    const c: Command = (auto.cmd = {});
    switch (s.type) {
      case "walkTo":
      case "walk": {
        const dx = s.x - P.x;
        if (P.st !== "ground") return;
        c.stay = s.stay;
        if (s.stair) {
          if (P.plat === s.to) return next();
          s.dir! > 0 ? (c.r = 1) : (c.l = 1);
          return;
        }
        if (Math.abs(dx) < 14) {
          if (s.type === "walk" && P.plat !== s.to) {
            dx >= 0 ? (c.r = 1) : (c.l = 1);
            if (auto.t > 0.6) next();
            return;
          }
          return next();
        }
        dx > 0 ? (c.r = 1) : (c.l = 1);
        return;
      }
      case "climbUp":
        if (P.st === "ground" && P.plat === s.to) return next();
        c.u = 1;
        return;
      case "climbDown":
        if (P.st === "ground" && P.plat === s.to) return next();
        c.d = 1;
        return;
      case "finishUp":
        if (P.st !== "climb") return next();
        c.u = 1;
        return;
      case "finishDown":
        if (P.st !== "climb") return next();
        c.d = 1;
        return;
      case "jump":
        if (P.st === "ground" && P.plat === s.to) return next();
        if (P.st === "ground" && auto.t > 0.9) {
          auto.t = 0;
        }
        c.j = P.st === "ground" && auto.t < 0.1 ? 1 : 0;
        return;
      case "drop":
        if (P.st === "ground" && P.plat === s.to) return next();
        c.d = 1;
        return;
    }
  }
  advance();
  return { auto: active as Auto | null, cmd: auto.cmd, then };
}
