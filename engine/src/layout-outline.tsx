/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type ParentProps,
} from "solid-js";
import type { AssetElement, EncounterElement } from "../../engine-bridge/layout-types";
import {
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Pencil,
  Search,
  TriangleAlert,
  Wallpaper,
} from "lucide";
import type { EditorCamera } from "./camera";
import { Action, ContextMenu, icon, type MenuEntry } from "./components/ui/Controls";
import { EditorInput } from "./components/ui/Field";
import { Button } from "./components/ui/Button";
import type { LayoutEditor } from "./layout-editor";
import { objectMenu } from "./object-menu";

export const emptyAssets = "No assets yet. Add one from Assets.";
export const titleCase = (id: string) =>
  id.replace(/[-_]+/g, " ").replace(/^./, (first) => first.toUpperCase());
export const elementName = (element: AssetElement | EncounterElement) => {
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

export function Outline(props: {
  editor: LayoutEditor;
  camera: EditorCamera;
  field: (node: HTMLInputElement) => void;
}) {
  const e = props.editor;
  const l = e.layers;
  const [query, setQuery] = createSignal("");
  const [rename, setRename] = createSignal<string | null>(null);
  const [menu, setMenu] = createSignal<{ x: number; y: number; id: string } | null>(null);
  const [drop, setDrop] = createSignal<string | null>(null);
  const filtered = createMemo(() =>
    e.elements().filter((a) => elementName(a).toLowerCase().includes(query().trim().toLowerCase())),
  );
  const depth = (a: AssetElement) => a.depthY ?? e.host.footY(a);
  // Front to back, the way it looks on the canvas.
  const groups = {
    Encounters: createMemo(() => filtered().filter((a) => a.kind === "encounter")),
    Floor: createMemo(() =>
      filtered()
        .filter((a) => a.kind === "asset")
        .filter((a) => a.plane === "floor")
        .sort((a, b) => depth(b) - depth(a)),
    ),
    Backdrop: createMemo(() =>
      filtered()
        .filter((a) => a.kind === "asset")
        .filter((a) => a.plane === "backdrop")
        .reverse(),
    ),
  };
  const names = ["Encounters", "Floor", "Backdrop"] as const;
  let list!: HTMLDivElement;
  let dragging = "";
  /** Picked in this list, so the camera goes there. A pick on the canvas only scrolls the list. */
  function pick(id: string, extend = false) {
    l.pick(id, extend);
    if (!extend) props.camera.reveal(id);
  }
  createEffect(
    () => e.selection(),
    (id) => {
      if (!id) return;
      if (untrack(query) && !untrack(filtered).some((a) => a.id === id)) setQuery("");
      queueMicrotask(() =>
        list
          ?.querySelector('[data-row="' + CSS.escape(id) + '"]')
          ?.scrollIntoView({ block: "nearest" }),
      );
    },
  );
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
  function Row(p: { item: AssetElement | EncounterElement }) {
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
                if (l.eligible(id)) setRename(id);
              }}
              onKeyDown={(ev) => {
                if (ev.key === "F2" && l.eligible(id)) setRename(id);
              }}
            >
              <span class="lo-thumb">
                <Show when={src()} fallback={<span class="lo-glyph lo-enc" />}>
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
            aria-label="Layer name"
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
    const [open, setOpen] = e.setting<boolean>("group." + p.name, true);
    // A search looks everywhere, and so does a pick on the canvas.
    const shown = () => open() || !!query() || groups[p.name]().some((a) => a.id === e.selection());
    return (
      <Show when={p.count}>
        <div class="lo-ogroup" data-open={String(shown())}>
          <Button
            class="lo-ohead"
            aria-expanded={shown() ? "true" : "false"}
            onClick={() => setOpen(!open())}
          >
            {icon(ChevronDown)}
            <span>{p.name}</span>
            <span>{p.count}</span>
          </Button>
          <Show when={shown()}>{p.children}</Show>
        </div>
      </Show>
    );
  }
  const [search, setSearch] = createSignal<HTMLInputElement>();
  return (
    <>
      <label class="input lo-search">
        {icon(Search)}
        <EditorInput
          type="search"
          aria-label="Search layers"
          placeholder="Layers"
          value={query()}
          ref={(node) => {
            props.field(node);
            queueMicrotask(() => setSearch(node));
          }}
          onInput={(ev) => setQuery(ev.currentTarget.value)}
          onKeyDown={(ev) => {
            if (ev.isComposing) return;
            const first = groups.Encounters()[0] ?? groups.Floor()[0] ?? groups.Backdrop()[0];
            if (ev.key === "Enter" && query() && first) {
              pick(first.id);
              ev.currentTarget.blur();
            }
            if (ev.key === "Escape" && query()) {
              ev.stopPropagation();
              setQuery("");
            }
            if (ev.key === "ArrowDown") {
              ev.preventDefault();
              list.querySelector<HTMLElement>(".lo-orow")?.focus();
            }
          }}
        />
        <Show when={!query() && search()}>
          <kbd>/</kbd>
        </Show>
      </label>
      <div
        class="lo-outline"
        ref={list}
        role="listbox"
        aria-multiselectable="true"
        aria-label="Layers"
      >
        <Show when={!query()}>
          <div class="lo-layer">
            <Button
              class="lo-orow"
              role="option"
              aria-selected={!e.selected() ? "true" : "false"}
              onClick={() => e.select(null)}
            >
              <span class="lo-thumb">{icon(Wallpaper)}</span>
              <span class="lo-nm">Scene</span>
              <span class="lo-meta">
                {e.host.dimensions().width} × {e.host.dimensions().height}
              </span>
            </Button>
          </div>
        </Show>
        <For each={names}>
          {(name) => (
            <Group name={name} count={groups[name]().length}>
              <For each={groups[name]()} keyed={(a) => a.id}>
                {(item) => <Row item={item()} />}
              </For>
            </Group>
          )}
        </For>
        <Show when={!filtered().length}>
          <div class="lo-empty">{query() ? "No layer is called that" : emptyAssets}</div>
        </Show>
      </div>
      <ContextMenu label="Layer" at={menu()} close={() => setMenu(null)} entries={entries()} />
    </>
  );
}
