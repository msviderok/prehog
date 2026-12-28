/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createMemo, createSignal, type ParentProps } from "solid-js";
import type { Layout, AssetElement } from "../../engine-bridge/layout-types";
import { ChevronDown, Eye, EyeOff, Lock, LockOpen, Pencil, TriangleAlert } from "lucide";
import type { EditorCamera } from "./camera";
import { Action, ContextMenu, icon, type MenuEntry } from "./components/ui/Controls";
import { EditorInput } from "./components/ui/Field";
import { Button } from "./components/ui/Button";
import type { LayoutEditor } from "./layout-editor";
import { objectMenu } from "./object-menu";

export const titleCase = (id: string) =>
  id.replace(/[-_]+/g, " ").replace(/^./, (first) => first.toUpperCase());
export const elementName = (element: Layout["elements"][number]) => {
  if (element.name) return element.name;
  if (element.kind === "asset" && element.upload) {
    return titleCase(
      element.upload.credit.image
        .split("/")
        .pop()!
        .replace(/\.[^.]+$/, ""),
    );
  }
  if (element.kind === "asset" && /^[\da-f]{8}-[\da-f-]{27}$/i.test(element.id)) {
    return titleCase(element.asset.replace(/\.[^.]+$/, ""));
  }
  const id = element.id.replace(/^encounter-/, "");
  return id.startsWith("hog_") ? titleCase(id.slice(4)) + " hog" : titleCase(id);
};

/** Everything that stands in the scene. */
export function Scenery(props: {
  editor: LayoutEditor;
  camera: EditorCamera;
  /** Shows the settings of the selection. */
  open: () => void;
}) {
  const e = props.editor;
  const l = e.layers;
  const [rename, setRename] = createSignal<string | null>(null);
  const [menu, setMenu] = createSignal<{ x: number; y: number; id: string } | null>(null);
  const [drop, setDrop] = createSignal<string | null>(null);
  const depth = (a: AssetElement) => a.depthY ?? e.host.footY(a);
  // Front to back, the way it looks on the canvas.
  const groups = {
    Encounters: createMemo(() => e.elements().filter((a) => a.kind === "encounter")),
    Collisions: createMemo(() => e.elements().filter((a) => a.kind === "obstacle")),
    Floor: createMemo(() =>
      e
        .elements()
        .filter((a) => a.kind === "asset")
        .filter((a) => a.plane === "floor")
        .sort((a, b) => depth(b) - depth(a)),
    ),
    Backdrop: createMemo(() =>
      e
        .elements()
        .filter((a) => a.kind === "asset")
        .filter((a) => a.plane === "backdrop")
        .reverse(),
    ),
  };
  const names = ["Encounters", "Collisions", "Floor", "Backdrop"] as const;
  let dragging = "";
  /** Picked in this list, so the camera goes there.  */
  function pick(id: string, extend = false) {
    l.pick(id, extend);
    if (!extend) props.camera.reveal(id);
  }
  const toggle = (id: string, flag: "locked" | "hidden") => {
    l.toggle(id, flag);
    if (!l.eligible(id) && e.selection() === id) e.select(null);
    e.setHovered(null);
  };
  const entries = createMemo<MenuEntry[]>(() => {
    const id = menu()?.id;
    if (!id) return [];
    if (!l.eligible(id))
      return (["hidden", "locked"] as const)
        .filter((flag) => l.flags()[flag].includes(id))
        .map((flag) => ({
          label: flag === "hidden" ? "Show while editing" : "Unlock",
          icon: flag === "hidden" ? Eye : LockOpen,
          run: () => toggle(id, flag),
        }));
    return [
      { label: "Rename", hint: "F2", icon: Pencil, run: () => setRename(id) },
      ...objectMenu(e, props.camera),
    ];
  });
  function Row(p: { item: Layout["elements"][number] }) {
    const id = p.item.id;
    const hidden = () => l.flags().hidden.includes(id);
    const locked = () => l.flags().locked.includes(id);
    const selected = () => l.ids().includes(id) || e.selection() === id;
    const src = () =>
      p.item.kind === "asset" ? (p.item.upload?.url ?? l.image(p.item)?.src) : undefined;
    const missing = () =>
      p.item.kind === "encounter" && !e.host.registry().encounters.includes(p.item.encounter);
    const orderable = () =>
      p.item.kind === "asset" && p.item.plane === "backdrop" && l.eligible(id);
    const save = (name: string) => {
      if (rename() !== id) return;
      setRename(null);
      if (name.trim() !== elementName(p.item)) e.edit({ type: "rename", id, name });
    };
    return (
      <div
        class="lo-layer"
        data-row={id}
        data-hover={String(e.hovered() === id)}
        data-off={hidden() || (p.item.kind === "asset" && p.item.disabled) ? "" : undefined}
        data-drop={drop() === id ? "" : undefined}
        onPointerEnter={() => {
          if (l.eligible(id)) e.setHovered(id);
        }}
        onPointerLeave={() => e.setHovered(null)}
        onContextMenu={(ev) => {
          ev.preventDefault();
          if (l.eligible(id) && !selected()) l.pick(id);
          setMenu({ x: ev.clientX, y: ev.clientY, id });
        }}
        draggable={orderable() && !rename() ? "true" : "false"}
        onDragStart={(ev) => {
          if (!orderable()) return ev.preventDefault();
          dragging = id;
          ev.dataTransfer?.setData("text/plain", id);
        }}
        onDragEnd={() => {
          dragging = "";
          setDrop(null);
        }}
        onDragOver={(ev) => {
          if (!dragging || !orderable()) return;
          ev.preventDefault();
          setDrop(id);
        }}
        onDrop={(ev) => {
          ev.preventDefault();
          if (dragging && orderable() && l.eligible(dragging))
            e.edit({ type: "order", id: dragging, target: id });
          dragging = "";
          setDrop(null);
        }}
      >
        <Show
          when={rename() === id}
          fallback={
            <Button
              class="lo-orow"
              role="option"
              aria-selected={selected() ? "true" : "false"}
              disabled={!l.eligible(id)}
              onClick={(ev) => pick(id, ev.shiftKey)}
              onDblClick={() => {
                if (l.eligible(id)) props.open();
              }}
              onKeyDown={(ev) => {
                if (ev.key === "F2" && l.eligible(id)) setRename(id);
              }}
            >
              <span class="lo-thumb">
                <Show
                  when={src()}
                  fallback={
                    <span
                      class={"lo-glyph " + (p.item.kind === "obstacle" ? "lo-obst" : "lo-enc")}
                    />
                  }
                >
                  {(url) => <img src={url()} draggable="false" alt="" loading="lazy" />}
                </Show>
              </span>
              <span class="lo-nm">{elementName(p.item)}</span>
              <Show when={missing()}>
                <span class="lo-warn" title="No code is registered for it">
                  {icon(TriangleAlert)}
                </span>
              </Show>
              <Show when={p.item.kind === "asset" && p.item.disabled}>
                <span class="lo-meta">Off</span>
              </Show>
            </Button>
          }
        >
          <EditorInput
            class="lo-layer-input"
            aria-label="Name"
            maxlength={100}
            value={elementName(p.item)}
            ref={(node) => queueMicrotask(() => node.select())}
            onBlur={(ev) => save(ev.currentTarget.value)}
            onKeyDown={(ev) => {
              if (ev.isComposing) return;
              if (ev.key === "Escape") {
                ev.preventDefault();
                ev.stopPropagation();
                setRename(null);
              }
              if (ev.key === "Enter") save(ev.currentTarget.value);
            }}
          />
        </Show>
        <div class="lo-layer-actions">
          <Action
            class="lo-plain"
            data-on={locked() ? "" : undefined}
            tip={locked() ? "Unlock" : "Lock"}
            aria-label={(locked() ? "Unlock " : "Lock ") + elementName(p.item)}
            onClick={() => toggle(id, "locked")}
          >
            {locked() ? icon(Lock) : icon(LockOpen)}
          </Action>
          <Action
            class="lo-plain"
            data-on={hidden() ? "" : undefined}
            tip={hidden() ? "Show while editing" : "Hide while editing"}
            aria-label={(hidden() ? "Show " : "Hide ") + elementName(p.item)}
            onClick={() => toggle(id, "hidden")}
          >
            {hidden() ? icon(EyeOff) : icon(Eye)}
          </Action>
        </div>
      </div>
    );
  }
  function Group(p: ParentProps<{ name: (typeof names)[number]; count: number }>) {
    const [open, setOpen] = e.setting<boolean>("group." + p.name, false);
    return (
      <Show when={p.count}>
        <div class="lo-ogroup" data-open={String(open())}>
          <Button
            class="lo-ohead"
            aria-expanded={open() ? "true" : "false"}
            onClick={() => setOpen(!open())}
          >
            {icon(ChevronDown)}
            <span>{p.name}</span>
            <span>{p.count}</span>
          </Button>
          <Show when={open()}>{p.children}</Show>
        </div>
      </Show>
    );
  }
  return (
    <>
      <div class="lo-outline" role="listbox" aria-multiselectable="true" aria-label="Scenery">
        <For each={names}>
          {(name) => (
            <Group name={name} count={groups[name]().length}>
              <For each={groups[name]()} keyed={(a) => a.id}>
                {(item) => <Row item={item()} />}
              </For>
            </Group>
          )}
        </For>
      </div>
      <ContextMenu label="Object" at={menu()} close={() => setMenu(null)} entries={entries()} />
    </>
  );
}
