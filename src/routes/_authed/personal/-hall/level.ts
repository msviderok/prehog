import type { AssetKey } from "./assets";
import { TITLE } from "./copy";
export type Look = "beam" | "plank" | "box" | "tread";
export interface Platform {
  id: string;
  x: number;
  w: number;
  y: number;
  solid?: boolean;
  look?: Look;
  stair?: Stair;
  cx?: number;
}
export interface Stair {
  from: string;
  x: number;
  top: number;
  bottom: number;
  n: number;
  run: number;
  dir: 1 | -1;
  treads?: Platform[];
  chain?: Platform[];
  foot?: number;
}
export interface Climb {
  x: number;
  w: number;
  top: number;
  bottom: number;
  look: "wall" | "ladder";
}
export interface Prop {
  k: AssetKey;
  x: number;
  b: number;
  w: number;
  z?: "behind" | "front";
  hit?: ThingId;
  tv?: 1;
}
export type ThingId =
  | "door"
  | "education"
  | "hobbies"
  | "drums"
  | "tv"
  | "reader"
  | "swing"
  | "conspiracy"
  | "car"
  | "hoops"
  | "rocket";
export interface Thing {
  id: ThingId;
  x: number;
  y: number;
  r?: number;
  pill?: string;
}
export interface Level {
  W: number;
  H: number;
  GY: number;
  name: string;
  stairs: Stair[];
  title: { x: number; y: number; h: string; p: string };
  labels: { x: number; y: number; t: string }[];
  platforms: Platform[];
  climbs: Climb[];
  posts: { x: number; top: number; bottom: number }[];
  spots: { x: number; top: number; h: number }[];
  amps: { x: number; y: number; w: number; h: number }[];
  props: Prop[];
  kit: { x: number; b: number; w: number };
  things: Thing[];
  start: { x: number; y: number };
}
export function leftWing(GY: number): { props: Prop[]; things: Thing[]; shelf: Platform } {
  return {
    props: [
      { k: "evo", x: 470, b: GY + 10, w: 1080, z: "behind" },
      { k: "teacher", x: 530, b: GY - 34, w: 450 },
      { k: "scientist", x: 1040, b: GY - 38, w: 320 },
      { k: "reader", x: 1650, b: GY - 225, w: 190, hit: "reader" },
      { k: "bookhead", x: 1700, b: GY + 4, w: 150 },
      { k: "belayer", x: 2050, b: GY + 6, w: 210 },
    ],
    things: [
      { id: "door", x: 120, y: GY, pill: "Go back" },
      { id: "education", x: 820, y: GY },
      { id: "reader", x: 1745, y: GY - 230, r: 150 },
      { id: "hobbies", x: 2200, y: GY },
    ],
    shelf: { id: "shelf", x: 1600, w: 290, y: GY - 230, look: "plank" },
  };
}
export function levelA(): Level {
  const W = 6450,
    H = 1300,
    GY = 1080,
    LY = 600,
    lw = leftWing(GY);
  return {
    W,
    H,
    GY,
    name: "Climbing hall",
    // open stair from the loft's right end down to the floor; descends to the right
    stairs: [{ from: "loft", x: 4650, top: LY, bottom: GY, n: 6, run: 115, dir: 1 }],
    title: { x: 150, y: 300, ...TITLE },
    labels: [
      { x: 900, y: GY - 600, t: "Education & roots" },
      { x: 2170, y: GY - 470, t: "Hobbies" },
      { x: 3420, y: LY - 420, t: "Music & band" },
      { x: 5700, y: GY - 600, t: "Off the clock" },
    ],
    platforms: [
      { id: "ground", x: 0, w: W, y: GY, solid: true },
      lw.shelf,
      { id: "loft", x: 2300, w: 2350, y: LY, look: "beam" },
      { id: "riser", x: 2950, w: 800, y: GY - 50, look: "box" },
    ],
    climbs: [
      { x: 2300, w: 300, top: LY, bottom: GY, look: "wall" },
      { x: 4550, w: 90, top: LY, bottom: GY, look: "ladder" },
    ],
    posts: [
      { x: 2870, top: LY + 52, bottom: GY },
      { x: 3850, top: LY + 52, bottom: GY },
    ],
    spots: [
      { x: 3150, top: LY + 60, h: GY - LY - 60 },
      { x: 3550, top: LY + 60, h: GY - LY - 60 },
    ],
    amps: [
      { x: 2990, y: GY - 50, w: 150, h: 170 },
      { x: 3580, y: GY - 50, w: 130, h: 140 },
    ],
    props: [
      ...lw.props,
      { k: "roper", x: 4500, b: 330, w: 140, z: "behind" },
      { k: "popcorn", x: 2670, b: LY + 8, w: 330 },
      { k: "tv", x: 3080, b: LY + 6, w: 400, hit: "tv", tv: 1 },
      { k: "swing", x: 3610, b: LY + 8, w: 500, hit: "swing" },
      { k: "conspiracy", x: 4210, b: LY + 8, w: 290, hit: "conspiracy" },
      { k: "car", x: 3870, b: GY + 12, w: 520, hit: "car" },
      { k: "cactus", x: 4790, b: GY + 8, w: 300, z: "behind" },
      { k: "hoops", x: 5470, b: GY + 8, w: 430, hit: "hoops" },
      { k: "rocket", x: 6020, b: GY + 10, w: 300, hit: "rocket" },
    ],
    kit: { x: 3130, b: GY - 50, w: 440 },
    things: [
      ...lw.things,
      { id: "drums", x: 3400, y: GY - 50 },
      { id: "tv", x: 3530, y: LY },
      { id: "swing", x: 3860, y: LY },
      { id: "conspiracy", x: 4360, y: LY },
      { id: "car", x: 4130, y: GY },
      { id: "hoops", x: 5680, y: GY },
      { id: "rocket", x: 6170, y: GY },
    ],
    start: { x: 320, y: GY },
  };
}
export function prepareLevel(L: Level) {
  // stairs become real tread platforms (n risers, n-1 treads) so physics + routing treat them like any floor
  for (const st of L.stairs || []) {
    const rise = (st.bottom - st.top) / st.n,
      top = L.platforms.find((p) => p.id === st.from);
    st.treads = [];
    for (let i = 1; i < st.n; i++) {
      const x = st.dir > 0 ? st.x + (i - 1) * st.run : st.x - i * st.run;
      const t: Platform = {
        id: "tread" + i,
        x,
        w: st.run,
        y: st.top + i * rise,
        look: "tread",
        stair: st,
      };
      st.treads.push(t);
      L.platforms.push(t);
    }
    st.chain = [top!, ...st.treads, L.platforms[0]!]; // high -> low
    st.foot = st.dir > 0 ? st.x + (st.n - 1) * st.run : st.x - (st.n - 1) * st.run;
  }
  L.platforms.forEach((p) => (p.cx = p.x + p.w / 2));
  return L;
}
