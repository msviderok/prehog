/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createMemo, createEffect, createSignal, type ParentProps } from "solid-js";
import type { AssetElement, EncounterElement } from "../../engine-bridge/layout-types";
import { Eye, EyeOff, Lock, LockOpen } from "lucide";
import { icon } from "./components/ui/Controls";
import { EditorInput } from "./components/ui/Field";
import { Button } from "./components/ui/Button";
import type { LayoutEditor } from "./layout-editor";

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
function Group(props: ParentProps<{ name: string; count?: number }>) {
  return (
    <div class="lo-ogroup">
      <h3>
        <span>{props.name}</span>
        <Show when={props.count !== undefined}>
          <span>{props.count}</span>
        </Show>
      </h3>
      {props.children}
    </div>
  );
}

export function Outline(props: { editor: LayoutEditor }) {
  const e = props.editor;
  const l = e.layers;
  const [query, setQuery] = createSignal("");
  const [rename, setRename] = createSignal<string | null>(null);
  const [menu, setMenu] = createSignal<string | null>(null);
  const filtered = createMemo(() =>
    e.elements().filter((a) => elementName(a).toLowerCase().includes(query().trim().toLowerCase())),
  );
  const encounters = createMemo(() => filtered().filter((a) => a.kind === "encounter"));
  const assets = createMemo(() => filtered().filter((a) => a.kind === "asset"));
  const depth = (a: AssetElement) => a.depthY ?? e.host.footY(a);
  const floor = createMemo(() =>
    assets()
      .filter((a) => a.plane === "floor")
      .sort((a, b) => depth(a) - depth(b)),
  );
  const backdrop = createMemo(() => assets().filter((a) => a.plane === "backdrop"));
  let list!: HTMLDivElement;
  let dragging = "";
  createEffect(
    () => e.selection(),
    (id) => {
      if (!id) return;
      if (query() && !filtered().some((a) => a.id === id)) setQuery("");
      queueMicrotask(() =>
        list
          ?.querySelector('[data-row="' + CSS.escape(id) + '"]')
          ?.scrollIntoView({ block: "nearest" }),
      );
    },
  );
  function Row(p: { item: AssetElement | EncounterElement }) {
    const a = p.item,
      id = a.id;
    const hidden = () => l.flags().hidden.includes(id),
      locked = () => l.flags().locked.includes(id);
    const selected = () => l.ids().includes(id) || e.selection() === id;
    const src = a.kind === "asset" ? (a.upload?.url ?? l.image(a)?.src) : null;
    const order = (target?: string) => {
      if (target && l.eligible(id) && l.eligible(target)) e.edit({ type: "order", id, target });
      setMenu(null);
    };
    const toggle = (flag: "locked" | "hidden") => {
      l.toggle(id, flag);
      if (!l.eligible(id) && e.selection() === id) e.select(null);
      e.setHovered(null);
      setMenu(null);
    };
    const beginRename = () => {
      setMenu(null);
      setRename(id);
    };
    const save = (name: string) => {
      if (rename() !== id) return;
      setRename(null);
      if (name.trim() !== elementName(a)) e.edit({ type: "rename", id, name });
    };
    return (
      <>
        <div
          class="lo-layer"
          data-row={id}
          data-hover={String(e.hovered() === id)}
          data-hidden={String(hidden())}
          onPointerEnter={() => {
            if (l.eligible(id)) e.setHovered(id);
          }}
          onPointerLeave={() => e.setHovered(null)}
          onContextMenu={(ev) => {
            ev.preventDefault();
            setMenu(id);
          }}
          draggable={
            a.kind === "asset" && a.plane === "backdrop" && l.eligible(id) && !rename()
              ? "true"
              : "false"
          }
          onDragStart={(ev) => {
            if (a.kind !== "asset" || a.plane !== "backdrop" || !l.eligible(id)) {
              ev.preventDefault();
              return;
            }
            dragging = id;
            ev.dataTransfer?.setData("text/plain", id);
          }}
          onDragEnd={() => (dragging = "")}
          onDragOver={(ev) => {
            if (dragging && a.kind === "asset" && a.plane === "backdrop") ev.preventDefault();
          }}
          onDrop={(ev) => {
            ev.preventDefault();
            if (dragging && l.eligible(id) && l.eligible(dragging))
              e.edit({ type: "order", id: dragging, target: id });
            dragging = "";
          }}
        >
          <Show
            when={rename() === id}
            fallback={
              <Button
                class="lo-orow"
                role="option"
                aria-selected={selected() ? "true" : "false"}
                aria-disabled={!l.eligible(id) ? "true" : "false"}
                onClick={(ev) => l.pick(id, ev.shiftKey)}
                onDblClick={() => {
                  if (l.eligible(id)) beginRename();
                }}
                onKeyDown={(ev) => {
                  if (ev.key === "F2" && l.eligible(id)) beginRename();
                }}
              >
                <Show when={src} fallback={<span class="lo-glyph lo-enc" />}>
                  {(url) => <img src={url()} draggable="false" alt="" />}
                </Show>
                <span class="lo-nm">{elementName(a)}</span>
                <span class="lo-meta">
                  {a.kind === "encounter"
                    ? e.host.registry().encounters.includes(a.encounter)
                      ? a.encounter
                      : "⚠ " + a.encounter
                    : a.disabled
                      ? "Off"
                      : a.plane === "floor"
                        ? "y " + depth(a).toFixed(1)
                        : ""}
                </span>
              </Button>
            }
          >
            <EditorInput
              class="lo-layer-input"
              aria-label="Layer name"
              maxlength={100}
              value={elementName(a)}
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
          <div class="lo-layer-actions" data-show={String(hidden() || locked())}>
            <Button
              class="lo-plain"
              type="button"
              title={locked() ? "Unlock" : "Lock"}
              aria-label={(locked() ? "Unlock " : "Lock ") + elementName(a)}
              onClick={() => toggle("locked")}
            >
              {locked() ? icon(Lock) : icon(LockOpen)}
            </Button>
            <Button
              class="lo-plain"
              type="button"
              title={hidden() ? "Show" : "Hide"}
              aria-label={(hidden() ? "Show " : "Hide ") + elementName(a)}
              onClick={() => toggle("hidden")}
            >
              {hidden() ? icon(EyeOff) : icon(Eye)}
            </Button>
          </div>
        </div>
        <Show when={menu() === id}>
          <div
            class="lo-layer-menu"
            ref={(node) => node.addEventListener("dismiss", () => setMenu(null))}
          >
            <Button class="lo-plain" type="button" disabled={!l.eligible(id)} onClick={beginRename}>
              Rename
            </Button>
            <Button class="lo-plain" type="button" onClick={() => toggle("hidden")}>
              {hidden() ? "Show" : "Hide"}
            </Button>
            <Button class="lo-plain" type="button" onClick={() => toggle("locked")}>
              {locked() ? "Unlock" : "Lock"}
            </Button>
            <Show when={a.kind === "asset" && a.plane === "backdrop" && l.eligible(id)}>
              <Button class="lo-plain" type="button" onClick={() => order(backdrop().at(-1)?.id)}>
                Bring to front
              </Button>
              <Button class="lo-plain" type="button" onClick={() => order(backdrop()[0]?.id)}>
                Send to back
              </Button>
            </Show>
            <Button class="lo-plain" type="button" onClick={() => setMenu(null)}>
              Close
            </Button>
          </div>
        </Show>
      </>
    );
  }
  return (
    <>
      <div class="dock-head">Layers</div>
      <EditorInput
        type="search"
        class="lo-layer-input"
        aria-label="Search layers"
        placeholder="Search layers"
        value={query()}
        onInput={(ev) => setQuery(ev.currentTarget.value)}
      />
      <div
        class="lo-outline"
        ref={list}
        role="listbox"
        aria-multiselectable="true"
        aria-label="Layers"
      >
        <Group name="Encounters" count={encounters().length}>
          <For each={encounters()}>{(item) => <Row item={item} />}</For>
        </Group>
        <Group name="Floor plane" count={floor().length}>
          <For each={floor()}>{(item) => <Row item={item} />}</For>
        </Group>
        <Group name="Backdrop" count={backdrop().length}>
          <For each={backdrop()}>{(item) => <Row item={item} />}</For>
        </Group>
        <Show when={!filtered().length}>
          <div class="lo-empty">{query() ? "No matching layers" : emptyAssets}</div>
        </Show>
      </div>
      <div class="lo-railfoot">
        <span>
          {l.selected().length ? l.selected().length + " selected" : assets().length + " assets"}
        </span>
        <span>{encounters().length} encounters</span>
      </div>
    </>
  );
}
