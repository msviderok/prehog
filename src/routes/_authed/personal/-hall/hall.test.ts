import { expect, it, vi } from "vite-plus/test";
import { levelA, prepareLevel, type ThingId } from "./level";
import { buildGraph, platAt, climbAt, route, findNear } from "./nav";
import { step, createPlayerState, readInput, placePlayer, G, JUMP } from "./physics";
import { planGoTo, autoCommand } from "./autopilot";
import { camTarget, measureScale } from "./camera";
import { pushKonami, loadSecrets, saveSecrets } from "./secrets";
const L = prepareLevel(levelA()),
  stair = L.stairs[0]!,
  foot = stair.foot!,
  graph = buildGraph(L),
  dt = 1 / 60;
const ids = ["tread1", "tread2", "tread3", "tread4", "tread5"];
function player(x = L.start.x, y = L.start.y) {
  const p = createPlayerState();
  placePlayer(p, L, x, y);
  return p;
}
const ctx = { jam: false, auto: false, onClimbStart() {} };
function hold(p: ReturnType<typeof player>, seconds: number, ...keys: string[]) {
  const seen = new Set<string>();
  for (let i = 0; i < seconds * 60; i++) {
    step(p, L, readInput(new Set(keys), new Set(), null), dt, ctx);
    seen.add(p.st === "ground" ? p.plat!.id : p.st);
  }
  return [...seen];
}
function thing(id: ThingId) {
  const t = L.things.find((th) => th.id === id)!;
  return { ...t, plat: platAt(L, t.x, t.y, 4)! };
}
it("expands the loft into five treads", () => {
  expect(stair.treads).toHaveLength(5);
  ids.forEach((id, i) =>
    expect(stair.treads![i]).toMatchObject({ id, x: 4650 + i * 115, y: 680 + i * 80, w: 115 }),
  );
  expect(foot).toBe(5225);
  expect(stair.chain!.map((p) => p.id)).toEqual(["loft", ...ids, "ground"]);
});
it("locates platforms and the wall", () => {
  expect(platAt(L, 3530, 600, 4)?.id).toBe("loft");
  expect(platAt(L, 100, 1080)?.id).toBe("ground");
  expect(climbAt(L, 2450, 900)?.look).toBe("wall");
});
it("walks up without leaving the ground", () => {
  const p = player(foot + 200, L.GY);
  expect(hold(p, 1.5, "ArrowLeft")).toEqual(["ground", ...[...ids].reverse(), "loft"]);
  expect(p.plat?.id).toBe("loft");
});
it("walks down without leaving the ground", () => {
  const p = player(stair.x - 150, 600);
  expect(hold(p, 1.3, "ArrowRight")).toEqual(["loft", ...ids, "ground"]);
  expect(p.plat?.id).toBe("ground");
});
it("walks under the stairs from the car", () => {
  const p = player(4130, L.GY);
  expect(hold(p, 2, "ArrowRight")).toEqual(["ground"]);
  expect(p.x).toBeGreaterThan(foot);
});
it("walks back under the stairs with Down", () => {
  const p = player(4130, L.GY);
  hold(p, 2, "ArrowRight");
  expect(hold(p, 1.6, "ArrowDown", "ArrowLeft")).toEqual(["ground"]);
  expect(p.x).toBeLessThan(stair.x);
});
it("drops through tread three", () => {
  const t = stair.treads![2]!;
  const p = player(t.cx!, t.y);
  hold(p, 0.5, "ArrowDown");
  expect(p.st).toBe("ground");
  expect(p.plat?.id).toBe("ground");
});
it("routes over the closest stairs or wall", () => {
  function path(a: ThingId, b: ThingId) {
    const from = thing(a),
      to = thing(b);
    return route(L, graph, from.plat, to.plat, from.x, to.x)!;
  }
  for (const edges of [path("hoops", "tv"), path("tv", "rocket")]) {
    expect(edges).toHaveLength(6);
    expect(edges.every((e) => e.type === "walk" && e.stair)).toBe(true);
  }
  expect(path("rocket", "car")).toEqual([]);
  expect(path("hobbies", "swing").some((e) => e.type === "climbUp")).toBe(true);
});
it("reaches every destination from spawn", () => {
  for (const { id } of L.things) {
    if (id === "door") continue;
    const p = player(),
      to = thing(id);
    let auto = planGoTo(L, graph, p, to.x, to.plat);
    expect(auto, id).toBeTruthy();
    for (let i = 0; i < 1800 && auto; i++) {
      auto = autoCommand(auto, p, dt).auto;
      step(p, L, readInput(new Set(), new Set(), auto), dt, { ...ctx, auto: !!auto });
    }
    expect(auto, id).toBeNull();
    expect(findNear(L, p, false)?.id, id).toBe(id);
  }
});
it("climbs the wall", () => {
  const p = player(2450, L.GY);
  hold(p, 1.6, "ArrowUp");
  expect(p.y).toBe(600);
  expect(p.st).toBe("ground");
});
it("launches at -1400 before gravity and lands on the same platform", () => {
  const p = player(),
    start = p.plat;
  hold(p, dt, " ");
  expect(p.st).toBe("air");
  expect(JUMP).toBe(1400);
  expect(p.vy).toBeCloseTo(-1400 + G * dt);
  hold(p, 1);
  expect(p.st).toBe("ground");
  expect(p.plat).toBe(start);
});
it("ignores empty viewport measurements while the hall is hidden", () => {
  expect(measureScale(0, 0)).toBeNull();
  expect(measureScale(0, 900)).toBeNull();
  expect(measureScale(1440, 0)).toBeNull();
});
it("clamps the camera and centres the kit", () => {
  const { S, viewW: w, viewH: h } = measureScale(1440, 900)!;
  expect(camTarget(player(0, 0), L, S, w, h, false)).toEqual({ x: 0, y: 0 });
  expect(camTarget(player(L.W, L.H), L, S, w, h, false)).toEqual({ x: L.W - w, y: L.H - h });
  expect(camTarget(player(), L, S, w, h, true).x + w / 2).toBe(L.kit.x + L.kit.w / 2);
});
it("recognises only the last ten keys", () => {
  let buf = ["a"];
  "arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a"
    .split(" ")
    .forEach((k, i) => {
      const result = pushKonami(buf, k);
      buf = result.buf;
      expect(result.hit).toBe(i === 9);
      expect(buf.length).toBeLessThanOrEqual(10);
    });
  expect(pushKonami(buf, "b").hit).toBe(false);
});
it("tolerates invalid or unavailable storage", () => {
  const fail = () => {
    throw Error("disabled");
  };
  vi.stubGlobal("local" + "Storage", {
    getItem: vi.fn(fail).mockReturnValueOnce("{" as never),
    setItem: fail,
  });
  try {
    expect(loadSecrets().size).toBe(0);
    expect(loadSecrets().size).toBe(0);
    expect(() => saveSecrets(new Set())).not.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("rejects an isolated platform", () => {
  const high = { x: 100, y: L.GY - 400, w: 300, id: "high" };
  const isolated = prepareLevel({
    ...levelA(),
    stairs: [],
    climbs: [],
    platforms: [L.platforms[0]!, high],
  });
  expect(planGoTo(isolated, buildGraph(isolated), player(), 200, high)).toBeNull();
});
