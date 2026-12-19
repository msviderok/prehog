import { createEffect, createSignal, onCleanup, untrack } from "solid-js";
import type { LayoutKey, Snapshot } from "../../engine-bridge/layout";
import type { Source } from "./logic/placement";

import { copies, createClipboard, pasteOffset } from "./logic/clipboard";
import type { AssetElement, Point } from "../../engine-bridge/layout-types";
import { createLayers } from "./layers";
import { translate } from "./logic/selection";
import { createLibrary } from "./library";
import type { EngineHost } from "./host";
import { DraftSession, historyTarget, type Direction } from "./logic/draft-status";
import { applyEdit, type LayoutEdit, type Selection } from "./logic/layout-edit";

import {
  clearWorkspace,
  readPreference,
  readOverlays,
  remember,
  restoreSelection,
} from "./logic/workspace";

export function createLayoutEditor(engine: EngineHost) {
  const resets = new Set<() => void>();
  function setting<T extends number | boolean>(name: string, initial: T) {
    const saved = readPreference(name);
    const [read, write] = createSignal<T>(() =>
      typeof saved === typeof initial ? saved : initial,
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
  const [action, setAction] = createSignal("");
  const [selection, setSelection] = createSignal<Selection>(null);
  const [tab, setTab] = createSignal("Design");
  /** The element under the pointer in the Outline, highlighted on the canvas. */
  const [hovered, setHovered] = createSignal<string | null>(null);
  const [revisionsRight, setRevisionsRight] = setting<boolean>("right", false);
  const [revisionOpen, setRevisionOpen] = setting<boolean>("revisions", false);
  const worldSections = {
    floor: setting<boolean>("world.floor", true),
    spawn: setting<boolean>("world.spawn", true),
    perspective: setting<boolean>("world.perspective", true),
    encounters: setting<boolean>("world.encounters", true),
  };
  const [worldHover, setWorldHover] = createSignal<string | null>(null);
  // The editor has its own bundle. Read DEV from the game that mounted it.
  const library = backend.dev ? untrack(createLibrary) : undefined;
  const itch = () => !!library;
  const itchLibrary = () => library!;
  const [uploads, setUploads] = createSignal<Awaited<ReturnType<typeof backend.uploads>>>([]);
  const refreshUploads = () => void backend.uploads().then(setUploads, () => {});
  refreshUploads();
  const [overlays, setOverlays] = createSignal(readOverlays(scene()));
  const [updated, update] = createSignal(0);
  const sessions = new Map<LayoutKey, DraftSession>();
  function get(key: LayoutKey) {
    let session = sessions.get(key);
    if (!session) {
      session = new DraftSession(key, backend, () => update((n) => n + 1));
      session.onCommit = () =>
        sessions.get(key === "perspective" ? scene() : "perspective")?.clearRedo();
      sessions.set(key, session);
      const created = session;
      queueMicrotask(() => void created.load());
    }
    return session;
  }
  const session = (key: LayoutKey) => {
    updated();
    return get(key);
  };
  const drafts = () => [session(scene()), session("perspective")];
  const status = () => {
    const states = drafts().map((draft) => draft.status);
    return (
      (["error", "syncing", "differs"] as const).find((state) => states.includes(state)) ?? "live"
    );
  };
  const active = () => session(selection() === "perspective" ? "perspective" : scene());
  const target = (direction: Direction) =>
    historyTarget(session(scene()), session("perspective"), direction);
  function travel(direction: Direction) {
    if (gesture()) return;
    session(scene()).commit();
    session("perspective").commit();
    target(direction)?.[direction]();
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
  // The comparison is editor-only. Never send historical snapshots to the game.
  const [peek, setPeek] = createSignal<{
    key: LayoutKey;
    revision: number;
    pinned: boolean;
    snapshot?: Snapshot | null;
  } | null>(null);
  const revisionCache = new Map<string, Promise<Snapshot | null>>();
  const clearPeek = () => setPeek(null);
  function peekRevision(key: LayoutKey, revision: number, pinned = false) {
    const current = untrack(peek);
    if (current?.pinned && !pinned) return;
    if (current?.key === key && current.revision === revision) {
      if (pinned) setPeek(current.pinned ? null : { ...current, pinned });
      return;
    }
    const id = `${key}:${revision}`;
    let pending = revisionCache.get(id);
    if (!pending) {
      pending = backend.revision(key, revision).catch(() => null);
      revisionCache.set(id, pending);
      if (revisionCache.size > 60) revisionCache.delete(revisionCache.keys().next().value!);
    }
    setPeek({ key, revision, pinned });
    void pending.then((snapshot) => {
      if (!snapshot) revisionCache.delete(id);
      setPeek((now) =>
        now?.key === key && now.revision === revision ? { ...now, snapshot } : now,
      );
    });
  }
  async function restore() {
    const shown = peek();
    if (!shown?.pinned || !shown.snapshot || gesture()) return;
    if ((await session(shown.key).restore(shown.revision, shown.snapshot)) && peek() === shown)
      select(shown.key === "perspective" ? "perspective" : null);
  }
  const select = (id: Selection, group?: string[], persist = true) => {
    if (id && !layers.eligible(id)) return;
    setPeek(null);
    setWorldHover(null);
    clearTimeout(nudgeTimer);
    const previous = active();
    previous.commit();
    if (id !== selection()) previous.setConfirm(null);
    if (id !== selection()) setCollision(false);
    setSelection(id && !host.locked().includes(id) ? id : null);
    const ids = group ?? (id && layers.assets().some((a) => a.id === id) ? [id] : []);
    layers.setIds(ids);
    if (persist) remember("selection." + scene(), ids.length ? ids : id ? [id] : []);
    if (id) {
      const section =
        id === "floor" || id === "spawn" || id === "perspective" || id === "encounters"
          ? id
          : elements().some((item) => item.id === id && item.kind === "encounter")
            ? "encounters"
            : null;
      setTab(section ? "World" : "Design");
      if (section && !worldSections[section][0]()) worldSections[section][1](true);
    }
  };
  const layers = createLayers(host, scene, elements, select);

  // Wait for the draft to load before filtering a saved selection. Recheck
  // membership after undo/redo without reselecting items the user cleared.
  let loadedScene: string | undefined;
  createEffect(
    () => ({ key: scene(), snapshot: session(scene()).snapshot }),
    ({ key, snapshot }) => {
      if (!snapshot || !("scene" in snapshot)) return;
      const first = loadedScene !== key;
      const ids = layers.ids();
      const saved = first ? readPreference("selection." + key) : ids.length ? ids : [selection()];
      const next = restoreSelection(saved, elements(), layers.eligible);
      if (first || next.selection !== selection() || next.ids.length !== ids.length) {
        setSelection(next.selection);
        layers.setIds(next.ids);
        setCollision(false);
        if (first) setTab(next.selection && !next.ids.length ? "World" : "Design");
        else remember("selection." + key, next.ids.length ? next.ids : [next.selection]);
      }
      loadedScene = key;
    },
  );
  function resetWorkspace() {
    clearWorkspace();
    for (const reset of resets) reset();
    layers.reset();
    setSelection(null);
    setCollision(false);
    setPeek(null);
    setTab("Design");
    setWorldHover(null);
    setOverlays(readOverlays(scene()));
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
      const previous = scene();
      for (const draft of drafts()) draft.setConfirm(null);
      clipboard.reset();
      pointer = undefined;
      placement.cancel();
      setGesture(null);
      select(null, undefined, false);
      loadedScene = undefined;
      setOverlays(readOverlays(next));
      host.preview(previous, null);
      setScene(next);
    }),
  );
  const preview = (key: LayoutKey) => {
    const draft = session(key);
    return draft.snapshot === draft.live ? null : draft.snapshot;
  };
  createEffect(
    () => ({
      key: scene(),
      layout: gesture() && layout() === gesture() ? gesture() : preview(scene()),
      perspective: gesture() && perspective() === gesture() ? gesture() : preview("perspective"),
    }),
    ({ key, layout: layoutDraft, perspective: perspectiveDraft }) => {
      host.preview(key, layoutDraft);
      host.preview("perspective", perspectiveDraft);
    },
  );
  onCleanup(() => {
    for (const [key, draft] of sessions) {
      draft.commit();
      host.preview(key, null);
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
    if (!active().busy) select(null);
  }
  function toggleCollision() {
    if (collision()) {
      setCollision(false);
      return;
    }
    const item = selected();
    if (item?.kind !== "asset" || item.plane !== "floor" || layers.selected().length !== 1) return;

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
  function transfer(command: string, inPlace: boolean, gutter: number) {
    const current = layout(),
      draft = session(scene());
    if (!current || draft.busy || draft.loading || peek() || gesture()) return;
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
      x: clip.x + (clip.width + gutter) / 2,
      y: clip.y + (clip.height + gutter - 32) / 2,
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
  const [plane, setPlane] = createSignal<"floor" | "backdrop">("floor");
  const snapping = {
    grid: setting<boolean>("gridSnap", true),
    visible: setting<boolean>("showGrid", false),
    objects: setting<boolean>("objectSnap", true),
    pixels: setting<boolean>("pixelSnap", true),
    step: setting<number>("gridStep", 8),
  };
  const placement = {
    modifiers: (_event: KeyboardEvent) => {},
    begin: (_source: Source, _event?: PointerEvent) => {},
    cancel: (): boolean => false,
    plane,
    setPlane,
    snapping,
    options: () => ({
      grid: snapping.grid[0](),
      objects: snapping.objects[0](),
      pixels: snapping.pixels[0](),
      step: snapping.step[0]() > 0 ? snapping.step[0]() : 8,
    }),
  };
  return {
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
    action,
    setAction,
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
    revisionsRight,
    setRevisionsRight,
    revisionOpen,
    setRevisionOpen,
    worldSections,
    setWorldHover,
    visibleOverlays: () => {
      const shown = overlays();
      const reveal = (id: string) =>
        worldHover() === id || (tab() === "World" && selection() === id);
      return {
        ...shown,
        Obstacles: collision() || shown.Obstacles,
        Floor: shown.Floor || reveal("floor") || reveal("spawn"),
        Perspective: shown.Perspective || reveal("perspective"),
        Triggers:
          shown.Triggers ||
          reveal("encounters") ||
          (tab() === "World" && selected()?.kind === "encounter"),
      };
    },
    itch,
    itchLibrary,
    uploads,
    refreshUploads,
    placement,
    host,
    scene,
    session,
    active,
    drafts,
    status,
    target,
    travel,
    clearPeek,
    restore,
    layout,
    perspective,
    elements,
    selected,
    selection,
    select,
    hovered,
    setHovered,
    peek,
    peekRevision,
    tab,
    setTab,
    overlays,
    toggle(key: keyof ReturnType<typeof overlays>) {
      const next = { ...overlays(), [key]: !overlays()[key] };
      setOverlays(next);
      remember("overlays." + scene(), next);
    },
    edit,
    remove,
  };
}

export type LayoutEditor = ReturnType<typeof createLayoutEditor>;
