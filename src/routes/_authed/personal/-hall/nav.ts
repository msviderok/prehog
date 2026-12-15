import type { Level, Platform, Climb } from "./level";
import { STEP, SPEED, CLIMB, type Player } from "./physics";
export interface Edge {
  from: Platform;
  to: Platform;
  type: "walk" | "climbUp" | "climbDown" | "jump" | "drop";
  x: number;
  c?: Climb;
  ax?: number;
  dir?: number;
  stair?: boolean;
  stay?: boolean;
}
interface Path {
  e: Edge;
  cost: number;
  prev: Path | null;
}
export function platAt(L: Level, x: number, y: number, tol = 2) {
  return L.platforms.find((p) => Math.abs(p.y - y) <= tol && x >= p.x && x <= p.x + p.w);
}
export function climbAt(L: Level, x: number, y: number) {
  return L.climbs.find(
    (c) => x > c.x - 10 && x < c.x + c.w + 10 && y >= c.top - 4 && y <= c.bottom + 4,
  );
}
export function below(L: Level, x: number, y: number) {
  return L.platforms
    .filter((p) => p.y > y + 1 && x >= p.x && x <= p.x + p.w)
    .sort((a, b) => a.y - b.y)[0];
}
export function buildGraph(L: Level): Edge[] {
  const GRAPH: Edge[] = [];
  for (const c of L.climbs) {
    const cx = c.x + c.w / 2,
      lo = platAt(L, cx, c.bottom, 4) || below(L, cx, c.bottom - 5),
      hi = platAt(L, cx, c.top, 4);
    if (lo && hi) {
      GRAPH.push({ from: lo, to: hi, type: "climbUp", x: cx, c });
      GRAPH.push({ from: hi, to: lo, type: "climbDown", x: cx, c });
    }
  }
  for (const st of L.stairs || []) {
    for (let i = 0; i < st.chain!.length - 1; i++) {
      const hi = st.chain![i]!,
        lo = st.chain![i + 1]!,
        b = i === 0 ? st.x : st.dir > 0 ? hi.x + hi.w : hi.x; // boundary x between hi and lo
      GRAPH.push({
        from: hi,
        to: lo,
        type: "walk",
        stair: true,
        x: b - 24 * st.dir,
        ax: b + 10 * st.dir,
        dir: st.dir,
      });
      GRAPH.push({
        from: lo,
        to: hi,
        type: "walk",
        stair: true,
        x: b + 24 * st.dir,
        ax: b - 10 * st.dir,
        dir: -st.dir,
      });
    }
  }
  for (const q of L.platforms) {
    if (q.solid || q.stair) continue;
    for (const ex of [q.x - 30, q.x + q.w + 30]) {
      const p = below(L, ex, q.y);
      if (p && !p.stair && p.y - q.y <= STEP && q.look === "box") {
        GRAPH.push({ from: p, to: q, type: "walk", x: ex < q.x ? q.x + 40 : q.x + q.w - 40 });
        GRAPH.push({ from: q, to: p, type: "walk", x: ex });
      }
    }
    const p = below(L, q.cx!, q.y);
    if (
      p &&
      p.y - q.y > STEP &&
      p.y - q.y <= 290 &&
      !GRAPH.some((g) => g.from === p && g.to === q)
    ) {
      GRAPH.push({ from: p, to: q, type: "jump", x: q.cx! });
      GRAPH.push({ from: q, to: p, type: "drop", x: q.cx! });
    }
  }
  return GRAPH;
}
// cheapest route by travel time: walking px + climbing (slower) + a flat cost for jumps/drops.
// So the planner takes the stairs when they're closer, the wall/ladder when those are.
export function edgeCost(e: Edge) {
  return e.c
    ? ((e.c.bottom - e.c.top) * SPEED) / CLIMB
    : e.type === "jump" || e.type === "drop"
      ? 160
      : 0;
}
const arrX = (e: Edge) => e.ax ?? e.x;
export function route(_L: Level, GRAPH: Edge[], from: Platform, to: Platform, x0: number, x1 = x0) {
  if (from === to) return [];
  const done = new Set(),
    open: Path[] = GRAPH.filter((e) => e.from === from).map((e) => ({
      e,
      cost: Math.abs(e.x - x0) + edgeCost(e),
      prev: null,
    }));
  let best = null;
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const n = open.shift()!;
    if (done.has(n.e)) continue;
    done.add(n.e);
    if (n.e.to === to) {
      const c = n.cost + Math.abs(x1 - arrX(n.e));
      if (!best || c < best.c) best = { n, c };
      continue;
    }
    for (const f of GRAPH)
      if (f.from === n.e.to && !done.has(f))
        open.push({ e: f, cost: n.cost + Math.abs(f.x - arrX(n.e)) + edgeCost(f), prev: n });
  }
  if (!best) return null;
  const out: Edge[] = [];
  for (let n: Path | null = best.n; n; n = n.prev) out.unshift(n.e);
  return out;
}
export function findNear(L: Level, P: Player, jam: boolean) {
  if (P.st === "climb" || jam) return null;
  let best = null,
    bd = 1e9;
  for (const th of L.things) {
    const r = th.r || 230,
      dx = Math.abs(th.x - P.x),
      dy = Math.abs(th.y - P.y);
    if (dx < r && dy < (th.r ? 40 : 120) && dx < bd) {
      best = th;
      bd = dx;
    }
  }
  return best;
}
