/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { Show, createMemo, createSignal } from "solid-js";
import type { Layout, AssetElement } from "../../engine-bridge/layout-types";
import {
  Eye,
  EyeOff,
  Folder,
  FolderOpen,
  Lock,
  LockOpen,
  Pencil,
  SquarePlus,
  TriangleAlert,
} from "lucide";
import type { EditorCamera } from "./camera";
import { Action, ContextMenu, Toggle, icon, type MenuEntry } from "./components/ui/Controls";
import { RenameInput } from "./components/ui/Field";
import { FileTree } from "./components/ui/Tree";
import type { LayoutEditor } from "./layout-editor";
import { createKeeper, type TreeNode } from "./logic/tree-nodes";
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

type Item = Layout["elements"][number];
const names = ["Encounters", "Collisions", "Floor", "Backdrop"] as const;
type Group = (typeof names)[number];
type NodeData = { group: Group } | { id: string };

/** An object that blocks the way has a second row, in Collisions. */
const boxRow = "box:";
const groupRow = "group:";
const idOf = (row: string) => (row.startsWith(boxRow) ? row.slice(boxRow.length) : row);

/** Everything that stands in the scene. */
export function Scenery(props: {
  editor: LayoutEditor;
  camera: EditorCamera;
  /** Shows the settings of the selection. */
  open: () => void;
}) {
  const e = props.editor;
  const l = e.layers;
  const [expanded, setExpanded] = e.setting<string[]>("scenery-open", []);
  /** Rows, not objects: only the one that was asked for turns into a field. */
  const [rename, setRename] = createSignal<string | null>(null);
  const [menu, setMenu] = createSignal<{ x: number; y: number; row: string } | null>(null);
  const [drop, setDrop] = createSignal<string | null>(null);
  /** The row that was picked last. The other one of the same object stays quiet. */
  const [touched, setTouched] = createSignal("");
  const depth = (a: AssetElement) => a.depthY ?? e.host.footY(a);
  const items = createMemo(() => new Map(e.elements().map((item) => [item.id, item])));
  // Front to back, the way it looks on the canvas.
  const groups = createMemo((): Record<Group, Item[]> => {
    const all = e.elements();
    const assets = all.filter((a) => a.kind === "asset");
    return {
      Encounters: all.filter((a) => a.kind === "encounter"),
      Collisions: all.filter(
        (a) => a.kind === "obstacle" || (a.kind === "asset" && !a.disabled && !!a.obstacle),
      ),
      Floor: assets.filter((a) => a.plane === "floor").sort((a, b) => depth(b) - depth(a)),
      Backdrop: assets.filter((a) => a.plane === "backdrop").reverse(),
    };
  });
  const keep = createKeeper<NodeData>();
  const nodes = createMemo(() =>
    keep(
      names
        // Boxes can be drawn when there are none yet.
        .filter((name) => name === "Collisions" || groups()[name].length)
        .map((group) => ({
          value: groupRow + group,
          label: group,
          data: { group },
          children: groups()[group].map((item) => ({
            value: group === "Collisions" && item.kind === "asset" ? boxRow + item.id : item.id,
            label: elementName(item),
            data: { id: item.id },
          })),
        })),
    ),
  );
  const isOpen = (group: Group) => expanded().includes(groupRow + group);
  /** The row that shows an object is selected. */
  function rowOf(id: string) {
    const item = items().get(id);
    if (item?.kind !== "asset" || !item.obstacle || item.disabled) return id;
    if (touched() && idOf(touched()) === id) return touched();
    return isOpen("Collisions") && !isOpen("Floor") ? boxRow + id : id;
  }
  const selected = createMemo(() => {
    const id = e.selection();
    const ids = l.ids().length ? l.ids() : id && items().has(id) ? [id] : [];
    return ids.map(rowOf);
  });
  function select(rows: string[], event?: Event): boolean {
    const { metaKey, ctrlKey, shiftKey } = (event ?? {}) as Partial<MouseEvent>;
    // Pressed again, the tree lets go of a row. Here it stays, or a double click would find nothing.
    if (!rows.length && !metaKey && !ctrlKey && !shiftKey) {
      const id = e.selection();
      if (id) props.camera.reveal(id);
      return false;
    }
    const wanted = rows.filter((row) => !row.startsWith(groupRow));
    // A group only opens and closes.
    if (rows.length && !wanted.length) return false;
    const ids = [...new Set(wanted.map(idOf))].filter(l.eligible);
    if (wanted.length && !ids.length) return false;
    if (ids.length > 1) {
      setTouched("");
      l.choose(ids);
      return true;
    }
    const [id] = ids;
    if (!id) {
      e.select(null);
      return true;
    }
    const row = wanted.find((one) => idOf(one) === id)!;
    setTouched(row);
    l.pick(id);
    // From Collisions its box is what is wanted.
    e.setCollision(row.startsWith(boxRow));
    props.camera.reveal(id);
    return true;
  }
  const toggle = (id: string, flag: "locked" | "hidden") => {
    l.toggle(id, flag);
    if (!l.eligible(id) && e.selection() === id) e.select(null);
    e.setHovered(null);
  };
  const entries = createMemo<MenuEntry[]>(() => {
    const row = menu()?.row;
    if (!row) return [];
    const id = idOf(row);
    if (!l.eligible(id))
      return (["hidden", "locked"] as const)
        .filter((flag) => l.flags()[flag].includes(id))
        .map((flag) => ({
          label: flag === "hidden" ? "Show while editing" : "Unlock",
          icon: flag === "hidden" ? Eye : LockOpen,
          run: () => toggle(id, flag),
        }));
    return [
      { label: "Rename", hint: "F2", icon: Pencil, run: () => setRename(row) },
      ...objectMenu(e, props.camera),
    ];
  });

  let dragging = "";
  const orderable = (id: string) => {
    const item = items().get(id);
    return item?.kind === "asset" && item.plane === "backdrop" && l.eligible(id);
  };
  function rowProps(node: TreeNode<NodeData>) {
    if (!node.data || "group" in node.data) return {};
    const { id } = node.data;
    const row = node.value;
    const item = items().get(id);
    return {
      "data-row": row,
      "data-hover": e.hovered() === id ? "" : undefined,
      "data-off": !l.eligible(id) || (item?.kind === "asset" && item.disabled) ? "" : undefined,
      "data-drop": drop() === id ? "" : undefined,
      draggable: orderable(id) && rename() !== row ? ("true" as const) : ("false" as const),
      onPointerEnter: () => {
        if (l.eligible(id)) e.setHovered(id);
      },
      onPointerLeave: () => e.setHovered(null),
      onContextMenu: (ev: MouseEvent) => {
        ev.preventDefault();
        if (l.eligible(id) && !l.ids().includes(id) && e.selection() !== id) {
          setTouched(row);
          l.pick(id);
        }
        setMenu({ x: ev.clientX, y: ev.clientY, row });
      },
      onDblClick: (ev: MouseEvent) => {
        if (l.eligible(id) && !(ev.target as Element).closest("button,input")) props.open();
      },
      onDragStart: (ev: DragEvent) => {
        if (!orderable(id)) return ev.preventDefault();
        dragging = id;
        ev.dataTransfer?.setData("text/plain", id);
      },
      onDragEnd: () => {
        dragging = "";
        setDrop(null);
      },
      onDragOver: (ev: DragEvent) => {
        if (!dragging || !orderable(id)) return;
        ev.preventDefault();
        setDrop(id);
      },
      onDrop: (ev: DragEvent) => {
        ev.preventDefault();
        if (dragging && orderable(id) && l.eligible(dragging))
          e.edit({ type: "order", id: dragging, target: id });
        dragging = "";
        setDrop(null);
      },
    };
  }
  function Picture(p: { id: string }) {
    const item = () => items().get(p.id);
    const src = () => {
      const one = item();
      return one?.kind === "asset" ? (one.upload?.url ?? l.image(one)?.src) : undefined;
    };
    return (
      <Show
        when={src()}
        fallback={
          <span class={"lo-glyph " + (item()?.kind === "obstacle" ? "lo-obst" : "lo-enc")} />
        }
      >
        {(url) => <img class="tree-thumb" src={url()} draggable="false" alt="" loading="lazy" />}
      </Show>
    );
  }
  function Label(p: { row: string; label: string }) {
    const id = idOf(p.row);
    const item = () => items().get(id);
    const missing = () => {
      const one = item();
      return one?.kind === "encounter" && !e.host.registry().encounters.includes(one.encounter);
    };
    const off = () => {
      const one = item();
      return one?.kind === "asset" && one.disabled;
    };
    return (
      <Show
        when={rename() === p.row}
        fallback={
          <>
            <span class="tree-name" title={p.label}>
              {p.label}
            </span>
            <Show when={missing()}>
              <span class="lo-warn" title="No code is registered for it">
                {icon(TriangleAlert)}
              </span>
            </Show>
            <Show when={off()}>
              <span class="sfx-num">Off</span>
            </Show>
          </>
        }
      >
        <RenameInput
          value={p.label}
          close={(name) => {
            setRename(null);
            if (name !== null && name.trim() !== p.label) e.edit({ type: "rename", id, name });
          }}
        />
      </Show>
    );
  }
  function Marks(p: { id: string; label: string }) {
    const locked = () => l.flags().locked.includes(p.id);
    const hidden = () => l.flags().hidden.includes(p.id);
    const press = (flag: "locked" | "hidden") => (event: MouseEvent) => {
      event.stopPropagation();
      toggle(p.id, flag);
    };
    return (
      <span class="tree-marks">
        <Action
          class="lo-plain"
          data-on={locked() ? "" : undefined}
          tip={locked() ? "Unlock" : "Lock"}
          aria-label={(locked() ? "Unlock " : "Lock ") + p.label}
          onClick={press("locked")}
        >
          {locked() ? icon(Lock) : icon(LockOpen)}
        </Action>
        <Action
          class="lo-plain"
          data-on={hidden() ? "" : undefined}
          tip={hidden() ? "Show while editing" : "Hide while editing"}
          aria-label={(hidden() ? "Show " : "Hide ") + p.label}
          onClick={press("hidden")}
        >
          {hidden() ? icon(EyeOff) : icon(Eye)}
        </Action>
      </span>
    );
  }
  return (
    <>
      <div
        class="rscroll scenery"
        onKeyDown={(ev) => {
          if (ev.key !== "F2") return;
          const row = (ev.target as Element).closest<HTMLElement>("[role=treeitem]")
            ?.firstElementChild as HTMLElement | null | undefined;
          const id = row?.dataset.row;
          if (id && l.eligible(idOf(id))) setRename(id);
        }}
      >
        <FileTree<NodeData>
          label="Scenery"
          nodes={nodes()}
          values={selected()}
          onValuesChange={select}
          expanded={expanded()}
          onExpandedChange={setExpanded}
          rowProps={rowProps}
          renderIcon={(node, open) =>
            node.data && "id" in node.data ? (
              <Picture id={node.data.id} />
            ) : (
              icon(open ? FolderOpen : Folder)
            )
          }
          renderLabel={(node) => <Label row={node.value} label={node.label} />}
          renderMeta={(node) =>
            node.data && "id" in node.data ? (
              <Marks id={node.data.id} label={node.label} />
            ) : (
              <span class="sfx-meta">
                <span class="sfx-num">{node.children?.length}</span>
                <Show when={node.label === "Collisions"}>
                  {/* The row would open and close with it. */}
                  <span onClick={(event) => event.stopPropagation()}>
                    <Toggle
                      tip="Draw collision boxes"
                      hint="B"
                      class="boxes"
                      on={e.drawing()}
                      change={e.toggleDrawing}
                    >
                      {icon(SquarePlus)}
                    </Toggle>
                  </span>
                </Show>
              </span>
            )
          }
        />
      </div>
      <ContextMenu label="Object" at={menu()} close={() => setMenu(null)} entries={entries()} />
    </>
  );
}
