import { createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";
import type { LayoutKey, Snapshot } from "../../engine-bridge/layout";
import type { Review } from "./credits";
import type { Source } from "./logic/placement";

import { copies, createClipboard, pasteOffset } from "./logic/clipboard";
import type {
  AssetElement,
  CurrentScene,
  LayoutCredit,
  Point,
} from "../../engine-bridge/layout-types";
import { createLayers } from "./layers";
import { translate } from "./logic/selection";
import { createLibrary } from "./library";
import type { EngineHost } from "./host";
import type { WorldSettings } from "../../engine-bridge/world-settings";
import { createHistory, takeStep, type Direction } from "./logic/history";
import { LiveSession } from "./logic/live-session";
import { obstacleRect, scenes } from "../../engine-bridge/layout-types";
import { imageUse } from "./logic/image-use";
import { applyEdit, newObstacle, type LayoutEdit, type Selection } from "./logic/layout-edit";

import {
  clearWorkspace,
  readPreference,
  readOverlays,
  remember,
  restoreSelection,
} from "./logic/workspace";

/** Which editor is there now. One that has just closed may still be saving. */
let latest = 0;

export function createLayoutEditor(engine: EngineHost) {
  const resets = new Set<() => void>();
  function setting<T extends number | boolean | string | object>(name: string, initial: T) {
    const saved = readPreference(name);
    const [read, write] = createSignal<T>(() =>
      saved !== null &&
      typeof saved === typeof initial &&
      Array.isArray(saved) === Array.isArray(initial)
        ? saved
        : initial,
    );
    const reset = () => write(() => initial);
    resets.add(reset);
    onCleanup(() => resets.delete(reset));
    return [
      read,
      (next: T) => {
        write(() => next);
        remember(name, next);
      },
    ] as const;
  }
  const { host, backend } = engine;
  const [scene, setScene] = createSignal(untrack(host.scene));
  const clipboard = createClipboard();
  let pointer: Point | undefined;
  const [collisionMode, setCollision] = createSignal(false);
  const collision = () =>
    collisionMode() && layers.selected().length === 1 && layers.selected()[0]?.plane === "floor";
  /** Every drag on the canvas makes a collision box of its own. */
  const [drawing, setDrawing] = createSignal(false);
  const [selection, setSelection] = createSignal<Selection>(null);
  /** Locked objects that were clicked. All that can be done with them is to unlock them. */
  const [lockedPick, setLockedPick] = createSignal<string[]>([]);
  /** How deep everything stands: in colours on the canvas, or pulled apart. */
  const [depth, writeDepth] = createSignal<"colour" | "tilt" | null>(null);
  function setDepth(next: "colour" | "tilt" | null) {
    if (next) {
      setCollision(false);
      setDrawing(false);
    }
    writeDepth(next);
  }
  /** The element under the pointer in the Outline, highlighted on the canvas. */
  const [hovered, setHovered] = createSignal<string | null>(null);
  const [worldHover, setWorldHover] = createSignal<string | null>(null);
  // The editor has its own bundle. Read DEV from the game that mounted it.
  const library = backend.dev ? untrack(createLibrary) : undefined;
  const itch = () => !!library;
  const itchLibrary = () => library!;
  const [uploads, setUploads] = createSignal<Awaited<ReturnType<typeof backend.uploads>>>([]);
  const refreshUploads = () => void backend.uploads().then(setUploads, () => {});
  refreshUploads();
  const [overlays, setOverlays] = createSignal(readOverlays());
  const [updated, update] = createSignal(0);
  const id = ++latest;
  const notify = () => {
    if (!closed) update((n) => n + 1);
  };
  const history = createHistory(localStorage);
  const sessions = new Map<LayoutKey, LiveSession>();
  let closed = false;
  function get(key: LayoutKey) {
    let session = sessions.get(key);
    if (!session) {
      session = new LiveSession(key, backend, notify, history.record);
      sessions.set(key, session);
    }
    return session;
  }
  const session = (key: LayoutKey) => {
    updated();
    return get(key);
  };
  /** What is live in every scene, for the ones that are not open here. */
  const [live, setLive] = createSignal<ReadonlyMap<LayoutKey, Snapshot | null> | null>(null);
  const useIn = (everywhere: ReadonlyMap<LayoutKey, Snapshot | null>) =>
    imageUse(
      scenes.map((key) => [key, sessions.get(key)?.snapshot ?? everywhere.get(key) ?? null]),
    );
  /** Where the images of packs are used. Null until every scene was looked at. */
  const usedImages = createMemo(() => {
    updated();
    const everywhere = live();
    return everywhere && useIn(everywhere);
  });
  async function checkUsedImages() {
    const everywhere = new Map(
      await Promise.all(scenes.map(async (key) => [key, await backend.live(key)] as const)),
    );
    setLive(everywhere);
    return useIn(everywhere);
  }
  const active = () => session(selection() === "perspective" ? "perspective" : scene());
  /** What didn't work, if anything: a scene that isn't there or a change that isn't live. */
  const problem = () => {
    updated();
    return [...sessions.values()].find((one) => one.error) ?? null;
  };
  /** Set by the camera. */
  const view = { reveal: (_ids: string[], _scene: CurrentScene) => {} };
  let travelling = false;
  /** Goes through one history for all scenes and world settings, and to the scene that changes. */
  async function travel(direction: Direction) {
    if (gesture() || travelling) return;
    clearTimeout(nudgeTimer);
    for (const one of sessions.values()) one.commit();
    travelling = true;
    try {
      for (let step = history.next(direction); step; step = history.next(direction)) {
        if ("kind" in step) {
          const target = direction === "undo" ? step.before : step.after;
          history.pass(direction, true);
          engine.world.update({
            filmGrain: target.filmGrain,
            shadow: target.shadow,
            touch: target.touch,
          });
          return;
        }
        const { key } = step;
        const one = get(key);
        await one.ready;
        // Not loaded. The step waits until it is.
        if (!one.snapshot) return;
        const next = takeStep(one.snapshot, step, direction);
        history.pass(direction, !!next);
        if (!next) continue;
        one.replace(next);
        if (key === "perspective") return;
        if (key !== host.scene()) engine.activate(key);
        const ids = Object.keys(step.elements);
        queueMicrotask(() => view.reveal(ids, key));
        return;
      }
    } finally {
      travelling = false;
    }
  }
  const [gesture, setGesture] = createSignal<Snapshot | null>(null);
  const layout = () => {
    const g = gesture();
    const snapshot = g && "scene" in g ? g : session(scene()).snapshot;
    return snapshot && "scene" in snapshot ? snapshot : null;
  };
  const perspective = () => {
    const g = gesture();
    const snapshot = g && "far" in g ? g : session("perspective").snapshot;
    return snapshot && "far" in snapshot ? snapshot : null;
  };
  const elements = () => layout()?.elements.filter(({ id }) => !host.locked().includes(id)) ?? [];
  const selected = () => elements().find(({ id }) => id === selection());
  const select = (id: Selection, group?: string[]) => {
    if (id && !layers.eligible(id)) return;
    setLockedPick([]);
    setWorldHover(null);
    clearTimeout(nudgeTimer);
    active().commit();
    if (id !== selection()) setCollision(false);
    setSelection(id && !host.locked().includes(id) ? id : null);
    const ids = group ?? (id && layers.assets().some((a) => a.id === id) ? [id] : []);
    layers.setIds(ids);
  };
  /** Locks the selection. The next click can take it back. */
  function lock() {
    const item = selected();
    if (!item) return;
    const ids = item.kind === "asset" ? [...layers.ids()] : [item.id];
    layers.mark(ids, "locked", true);
    select(null);
    setLockedPick(ids);
  }
  function unlock() {
    const ids = lockedPick();
    layers.mark(ids, "locked", false);
    setLockedPick([]);
    // Only what is unlocked can be selected.
    queueMicrotask(() => {
      const assets = layers.assets().filter((a) => ids.includes(a.id));
      if (assets.length) layers.choose(ids);
      else select(ids[0] ?? null);
    });
  }
  const layers = createLayers(host, scene, elements, select);

  // Recheck membership after undo/redo without reselecting items the user cleared.
  let loadedScene: string | undefined;
  createEffect(
    () => ({ key: scene(), snapshot: session(scene()).snapshot }),
    ({ key, snapshot }) => {
      if (!snapshot || !("scene" in snapshot)) return;
      if (loadedScene !== key) {
        loadedScene = key;
        return;
      }
      const ids = layers.ids();
      const next = restoreSelection(ids.length ? ids : [selection()], elements(), layers.eligible);
      if (next.selection !== selection() || next.ids.length !== ids.length) {
        setSelection(next.selection);
        layers.setIds(next.ids);
        setCollision(false);
      }
    },
  );
  function resetWorkspace() {
    clearWorkspace();
    for (const reset of resets) reset();
    layers.reset();
    setSelection(null);
    setLockedPick([]);
    setCollision(false);
    setDrawing(false);
    writeDepth(null);
    setWorldHover(null);
    setOverlays(readOverlays());
  }
  let nudgeTimer: ReturnType<typeof setTimeout> | undefined;
  function nudge(delta: { x: number; y: number }) {
    const item = selected();
    if (!item) return;
    if (collision() && item.kind === "asset") {
      const rect = collisionRect(item);
      const { x, y } = delta;
      edit(
        {
          type: "asset",
          id: item.id,
          fields: {
            obstacle: {
              ...item.obstacle,
              box: "drawn",
              rect: { x1: rect.x1 + x, x2: rect.x2 + x, y1: rect.y1 + y, y2: rect.y2 + y },
            },
          },
        },
        false,
      );
    } else
      edit(
        item.kind === "asset"
          ? translate(layers.selected(), delta)
          : { type: "move", id: item.id, delta },
        false,
      );
    clearTimeout(nudgeTimer);
    const draft = active();
    nudgeTimer = setTimeout(() => draft.commit(), 300);
  }
  onCleanup(() => clearTimeout(nudgeTimer));
  onCleanup(
    host.onScene((next) => {
      if (next === scene()) return;
      clipboard.reset();
      pointer = undefined;
      placement.cancel();
      setGesture(null);
      select(null);
      setDrawing(false);
      setScene(next);
    }),
  );
  createEffect(
    () => {
      updated();
      const held = gesture();
      const now = [...sessions].map(
        ([key, one]) => [key, one.edited ? one.snapshot : null] as [LayoutKey, Snapshot | null],
      );
      return held ? [...now, ["scene" in held ? held.scene : "perspective", held] as const] : now;
    },
    (shown) => {
      for (const [key, snapshot] of shown) host.preview(key, snapshot);
    },
  );
  const leave = (event: BeforeUnloadEvent) => {
    const open = [...sessions.values()].filter((one) => one.unsaved);
    if (!open.length) return;
    event.preventDefault();
    for (const one of open) void one.flush();
  };
  window.addEventListener("beforeunload", leave);
  onCleanup(() => {
    closed = true;
    window.removeEventListener("beforeunload", leave);
    for (const [key, one] of sessions) {
      one.commit();
      // Until it is live, the game shows what was edited here.
      host.preview(key, one.edited ? one.snapshot : null);
      void one.flush().then(() => {
        if (id === latest) host.preview(key, null);
      });
    }
  });
  function edit(
    change: LayoutEdit,
    commit = true,
    draft = session(
      change.type === "anchor" || change.type === "reset-perspective" ? "perspective" : scene(),
    ),
    base = draft.snapshot,
  ) {
    if (!base) return;
    const next = applyEdit(base, change, host.locked());
    if (commit) {
      draft.commit();
      draft.commit(next);
    } else draft.change(next);
  }
  function remove() {
    const element = selected();
    if (!element) return;
    edit(
      element.kind === "asset"
        ? { type: "batch", edits: layers.selected().map(({ id }) => ({ type: "remove", id })) }
        : { type: "remove", id: element.id },
    );
    select(null);
  }
  function toggleDrawing() {
    if (!drawing()) {
      select(null);
      writeDepth(null);
    }
    setDrawing(!drawing());
  }
  function toggleCollision() {
    if (collision()) {
      setCollision(false);
      return;
    }
    const item = selected();
    if (item?.kind !== "asset" || item.plane !== "floor" || layers.selected().length !== 1) return;
    writeDepth(null);
    setCollision(true);
  }
  function spriteRect(item: AssetElement) {
    const source = item.upload ?? layers.image(item);
    return source ? host.previewFootprint(item, source) : host.footprint(item.id);
  }
  function collisionRect(item: AssetElement) {
    if (item.obstacle?.box === "drawn") return item.obstacle.rect;
    const foot = host.footY(item);
    return spriteRect(item) ?? { x1: item.x, y1: foot - 1, x2: item.x + 1, y2: foot };
  }
  function transfer(command: string, inPlace = false) {
    const current = layout(),
      draft = session(scene());
    if (!current || gesture()) return;
    const one = selected();
    if (command === "d" && one?.kind === "obstacle") {
      const { step } = placement.options(),
        { width, height } = host.dimensions(),
        rect = obstacleRect(one),
        x = (step * 100) / width,
        y = (step * 100) / height;
      const element = newObstacle(current.elements, {
        x1: rect.x1 + x,
        x2: rect.x2 + x,
        y1: rect.y1 + y,
        y2: rect.y2 + y,
      });
      edit({ type: "add", element });
      select(element.id);
      return;
    }
    const items = command === "v" ? clipboard.read(current) : layers.selected();
    if (!items.length) return;
    if (command === "c" || command === "x") {
      clipboard.copy(items);
      if (command === "x") remove();
      return;
    }
    const size = host.dimensions(),
      frame = host.frame(),
      clip = engine.clip();
    if (!frame.width || !frame.height) return;
    const client = pointer ?? {
      x: clip.x + clip.width / 2,
      y: clip.y + clip.height / 2,
    };
    const pastePoint = {
      x: ((client.x - frame.x) * 100) / frame.width,
      y: ((client.y - frame.y) * 100) / frame.height,
    };
    const delta =
      command === "d"
        ? clipboard.offset(items, size, placement.options().step)
        : inPlace
          ? { x: 0, y: 0 }
          : pasteOffset(items, pastePoint, size, layers.image);
    const added = copies(items, delta);
    draft.commit();
    draft.commit({ ...current, elements: [...current.elements, ...added] });
    layers.chooseAdded(added.map((a) => a.id));
    if (command === "d") clipboard.remember(added, delta);
  }
  const snapping = {
    grid: setting<boolean>("gridSnap", true),
    visible: setting<boolean>("showGrid", false),
    objects: setting<boolean>("objectSnap", true),
    pixels: setting<boolean>("pixelSnap", true),
    step: setting<number>("gridStep", 8),
  };
  /** Something nobody has checked the rights of. It waits for an answer before it is placed. */
  const [asking, setAsking] = createSignal<CreditQuestion | null>(null);
  const placement = {
    modifiers: (_event: KeyboardEvent) => {},
    begin: (_source: Source, _event?: PointerEvent) => {},
    cancel: (): boolean => false,
    busy: () => false,
    snapping,
    options: () => ({
      grid: snapping.grid[0](),
      objects: snapping.objects[0](),
      pixels: snapping.pixels[0](),
      step: snapping.step[0]() > 0 ? snapping.step[0]() : 8,
    }),
  };
  return {
    problem,
    view,
    asking,
    /** true when the rights are confirmed. */
    ask: (question: Omit<CreditQuestion, "answer">) =>
      new Promise<boolean>((resolve) => {
        setAsking({
          ...question,
          answer(yes) {
            setAsking(null);
            resolve(yes);
          },
        });
      }),
    setting,
    resetWorkspace,
    selectedObstacle: () => {
      const a = selected();
      return a?.kind === "asset" && a.obstacle?.box === "drawn" ? a.obstacle : undefined;
    },
    backend,
    clipboard,
    transfer,
    spriteRect,
    collisionRect,
    collision,
    setCollision,
    toggleCollision,
    drawing,
    setDrawing,
    toggleDrawing,
    depth,
    setDepth,
    lockedPick,
    setLockedPick,
    lock,
    unlock,
    trackPointer: (p: Point | undefined) => (pointer = p),
    gesture,
    field(change: LayoutEdit, commit: boolean) {
      const draft = session(change.type === "anchor" ? "perspective" : scene());
      const base = gesture() ?? draft.snapshot;
      if (!base) return;
      const next = applyEdit(base, change, host.locked());
      if (commit) {
        setGesture(null);
        draft.commit();
        draft.commit(next);
      } else setGesture(next);
    },
    interaction: { cancel: (): boolean => false },
    layers,
    nudge,
    setGesture,
    setWorldHover,
    visibleOverlays: () => {
      const shown = overlays();
      const reveal = (id: string) => worldHover() === id || selection() === id;
      if (depth()) return { Obstacles: true, Triggers: false, Floor: false, Perspective: false };
      return {
        ...shown,
        Obstacles: collision() || drawing() || shown.Obstacles || selected()?.kind === "obstacle",
        Floor: shown.Floor || reveal("floor") || reveal("spawn"),
        Perspective: shown.Perspective || reveal("perspective"),
        Triggers: shown.Triggers || selected()?.kind === "encounter",
      };
    },
    itch,
    itchLibrary,
    uploads,
    refreshUploads,
    usedImages,
    checkUsedImages,
    placement,
    host,
    scene,
    session,
    travel,
    layout,
    perspective,
    elements,
    selected,
    selection,
    select,
    hovered,
    setHovered,
    overlays,
    toggle(key: keyof ReturnType<typeof overlays>) {
      const next = { ...overlays(), [key]: !overlays()[key] };
      // What is selected is always shown, so hiding it also lets go of it.
      if (!next[key]) {
        const id = selection();
        const kind = selected()?.kind;
        if (key === "Obstacles") {
          setDrawing(false);
          setCollision(false);
        }
        if (
          (key === "Floor" && (id === "floor" || id === "spawn")) ||
          (key === "Perspective" && id === "perspective") ||
          (key === "Triggers" && kind === "encounter") ||
          (key === "Obstacles" && kind === "obstacle")
        )
          select(null);
      }
      setOverlays(next);
      remember("overlays", next);
    },
    edit,
    remove,
    recordWorld(before: WorldSettings, after: WorldSettings) {
      history.record({ kind: "world", before, after });
    },
  };
}

export type CreditQuestion = {
  credit: LayoutCredit;
  src: string;
  evidence: readonly string[];
  /** Keeps the answer for the whole pack. */
  confirm: (review: Review) => boolean;
  answer: (yes: boolean) => void;
};
export type LayoutEditor = ReturnType<typeof createLayoutEditor>;
