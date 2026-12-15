import { createSignal, onCleanup, For, Show } from "solid-js";
import {
  original,
  ranges,
  type Material,
  type Texture,
  type HallEvent,
} from "../../engine-bridge";
import { createLibrary } from "./library";
import { Button } from "./components/ui/Button";
import { publishingBridge, PublishingPanel } from "./publishing";
import { Adjustment } from "./components/ui/Adjustment";

function label(name: string) {
  return name.replace("_", " ").replace(/-(\d+)x\d+\.png$/, " · $1px");
}

export function createFloorInspector(send: (command: object) => void, desktop: () => boolean) {
  const bridge = publishingBridge(send);
  const [loadedLabel, setLoadedLabel] = createSignal<{ name: string; label: string }>();
  const [publishing, setPublishing] = createSignal(false);
  let publishingButton!: HTMLButtonElement;
  const [textures, setTextures] = createSignal<Texture[]>([]);
  const [mode, setMode] = createSignal<"idle" | "inspect" | "edit">("idle");
  const [current, setCurrent] = createSignal(original);
  const [preview, setPreview] = createSignal<Material | null>(null);
  const [comparing, setComparing] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const [history, setHistory] = createSignal<Material[]>([]);
  const visible = () => (comparing() ? current() : (preview() ?? current()));
  const ready = () => textures().length > 0;
  const library = createLibrary({
    textures,
    selected: () => current().name,
    material: current,
    desktop,
    previewed: () => (comparing() ? undefined : preview()?.name),
    preview: (name) => tryMaterial({ ...current(), name }),
    keep: (name) => keep({ ...current(), name }),
    restore,
  });
  let trigger!: HTMLButtonElement;

  function apply(material: Material) {
    setComparing(false);
    setFailed(false);
    send({ type: "floor.apply", material });
  }
  function tryMaterial(material: Material) {
    setPreview(material);
    apply(material);
  }
  function restore() {
    if (!preview()) return;
    setPreview(null);
    apply(current());
  }
  function keep(material: Material) {
    const before = current();
    if (
      before.name !== material.name ||
      before.tile !== material.tile ||
      before.opacity !== material.opacity ||
      before.hue !== material.hue
    ) {
      setHistory((items) => [...items.slice(-49), before]);
    }
    setCurrent(material);
    setPreview(null);
    apply(material);
  }
  function undo() {
    const previous = history().at(-1);
    if (!previous) return;
    setHistory((items) => items.slice(0, -1));
    setCurrent(previous);
    setPreview(null);
    apply(previous);
  }
  function select(next: "idle" | "inspect" | "edit") {
    restore();
    setMode(next);
    setPublishing(false);
    send({ type: "floor.inspect", enabled: next === "inspect" });
    if (next === "idle") trigger?.focus();
    if (next === "edit")
      requestAnimationFrame(() => {
        document.querySelector<HTMLButtonElement>('.swatches [aria-pressed="true"]')?.focus();
      });
  }
  function escape() {
    if (preview()) restore();
    else if (publishing()) {
      setPublishing(false);
      publishingButton?.focus();
    } else if (!library.closeDetail() && mode() !== "idle") select("idle");
  }
  function receive(event: HallEvent) {
    switch (event.type) {
      case "prehog.hall":
        bridge.reset();
        setPublishing(false);
        setLoadedLabel(undefined);
        setTextures(event.ready ? event.textures : []);
        setMode("idle");
        setCurrent(original);
        setPreview(null);
        setComparing(false);
        setHistory([]);
        setFailed(false);
        break;
      case "floor.selected":
        if (mode() === "inspect") select("edit");
        break;
      case "floor.escape":
        escape();
        break;
      case "floor.failed":
        if (visible().name !== event.name) break;
        if (!preview() && history().length) undo();
        setFailed(true);
        break;
      case "floor.applied":
        break;
    }
  }
  function keys(event: KeyboardEvent) {
    if (event.key === "Escape") escape();
    if (event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLInputElement && event.target.type !== "range")) return;
    if (
      event.code === "KeyC" &&
      !event.repeat &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      preview()
    ) {
      setComparing(true);
      send({ type: "floor.apply", material: current() });
    }
    if (mode() === "edit" && !publishing() && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      undo();
    }
  }
  function endCompare(event: KeyboardEvent | Event) {
    if (event instanceof KeyboardEvent && event.code !== "KeyC") return;
    const candidate = preview();
    if (comparing() && candidate) apply(candidate);
  }
  window.addEventListener("keydown", keys);
  window.addEventListener("keyup", endCompare);
  window.addEventListener("blur", endCompare);
  onCleanup(() => {
    window.removeEventListener("keydown", keys);
    window.removeEventListener("keyup", endCompare);
    window.removeEventListener("blur", endCompare);
  });

  function Controls() {
    return (
      <div role="group" aria-label="Floor selection">
        <Button
          disabled={!ready()}
          ref={(el) => {
            trigger = el as HTMLButtonElement;
          }}
          aria-pressed={mode() !== "idle" ? "true" : "false"}
          onClick={() => {
            select(mode() === "idle" ? "inspect" : "idle");
          }}
        >
          {mode() === "idle" ? "Inspect" : "Close"}
        </Button>
        <Show when={mode() === "inspect"}>
          <Button onClick={() => select("edit")}>Floor</Button>
        </Show>
      </div>
    );
  }

  function Panel() {
    return (
      <Show when={mode() === "edit"}>
        <aside aria-label="Floor inspector">
          <div class="panel-heading">
            <h2>Floor</h2>
            <Show when={!publishing()}>
              <Button disabled={!history().length} onClick={undo}>Undo</Button>
              <Button onClick={() => keep(original)}>Reset</Button>
            </Show>
            <Button ref={(element) => { publishingButton = element as HTMLButtonElement; }}
              aria-expanded={publishing() ? "true" : "false"}
              onClick={() => { restore(); setPublishing(!publishing()); }}>
              {publishing() ? "Back" : "Publishing"}
            </Button>
          </div>
          <Show when={publishing()} fallback={
            <>
          <div class="material-title">
            <span>{library.asset(visible().name)?.label ?? label(visible().name)}</span>
            <span>{comparing() ? "Comparing" : preview() ? "Preview" : "Selected"}</span>
          </div>
          <library.Browser />
          <Show when={library.tab() !== "itch.io" && !library.openDetail()}>
            <div class="adjustments">
              {(["tile", "opacity", "hue"] as const).map((key) => (
                <Adjustment
                  label={{ tile: "Tile size", opacity: "Opacity", hue: "Hue" }[key]}
                  bounds={ranges[key]}
                  step={key === "tile" ? 16 : 1}
                  unit={{ tile: "px", opacity: "%", hue: "°" }[key]}
                  value={visible()[key]}
                  change={(value) => tryMaterial({ ...current(), [key]: value })}
                  commit={(value) => keep({ ...current(), [key]: value })}
                />
              ))}
            </div>
            <p role="status">
              {failed()
                ? "Texture unavailable. Previous image retained."
                : "Hover or use arrows to preview. Hold C to compare. Click or press Enter to keep. Esc cancels."}
            </p>
          </Show>
            </>
          }>
            <PublishingPanel bridge={bridge} material={current()} asset={library.asset(current().name)}
              label={library.asset(current().name)?.label ?? (loadedLabel()?.name === current().name ? loadedLabel()!.label : label(current().name))}
              failed={failed()} load={(draft) => {
                if (draft.credit) setLoadedLabel({ name: draft.material.name, label: draft.credit.image });
                keep(draft.material);
              }} />
          </Show>
        </aside>
      </Show>
    );
  }
  return {
    receive,
    receivePublishing: bridge.receive,
    ready,
    mode,
    Panel,
    Controls,
    library,
    edit: () => select("edit"),
    close: () => select("idle"),
  };
}
