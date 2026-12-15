import { createSignal, onCleanup, Show } from "solid-js";
import { render } from "@solidjs/web";
import { Box, Blocks, X, createElement, Monitor, Smartphone, Tablet, type IconNode } from "lucide";
import { isHallEvent } from "../../engine-bridge";
import { Button } from "./components/ui/Button";
import { createFloorInspector } from "./floor";
import { Field, Filter } from "./components/ui/Field";
import { Adjustment } from "./components/ui/Adjustment";
import "./styles/editor.css";

function icon(node: IconNode) {
  const svg = createElement(node);
  svg.setAttribute("aria-hidden", "true");
  return svg;
}

const sizes = [
  { name: "Fit", width: "100%", icon: Monitor },
  { name: "Tablet", width: "768px", icon: Tablet },
  { name: "Phone", width: "390px", icon: Smartphone },
];

function Sidebar() {
  const [size, setSize] = createSignal(sizes[0]!);
  const [browsing, setBrowsing] = createSignal(false);
  const [components, setComponents] = createSignal(false);
  const [scene, setScene] = createSignal("");
  const [dimensions, setDimensions] = createSignal("");
  const [bottomDock, setBottomDock] = createSignal(false);
  let componentsButton!: HTMLButtonElement;
  const post = (message: object) => window.parent.postMessage(message, location.origin);
  const floor = createFloorInspector(post, () => !bottomDock());
  function toggleComponents(open: boolean) {
    if (open && floor.mode() !== "idle") floor.close();
    setComponents(open);
    post({ type: "engine.components", open });
    if (!open) componentsButton.focus();
  }
  function receive(event: MessageEvent) {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (
      data?.type === "engine.scene" &&
      typeof data.path === "string" &&
      typeof data.components === "boolean" &&
      Number.isFinite(data.width) &&
      Number.isFinite(data.height)
    ) {
      setScene(data.path);
      setDimensions(data.width + " × " + data.height);
      setComponents(data.components);
      setBottomDock(data.bottomDock === true);
    } else if (isHallEvent(event, window.parent)) floor.receive(event.data);
    else floor.receivePublishing(data);
  }
  window.addEventListener("message", receive);
  onCleanup(() => window.removeEventListener("message", receive));
  return (
    <main data-bottom-dock={bottomDock() ? "" : undefined}>
      <header>
        <strong>{icon(Box)} Prehog Engine</strong>
        <Button
          title="Exit engine mode and discard local edits"
          aria-label="Exit engine mode"
          onClick={(event) => post({ type: "engine.exit", pointer: event.detail > 0 })}
        >
          {icon(X)}
        </Button>
      </header>
      <div class="viewport-controls">
        <div class="material-title">
          <strong>{scene()}</strong>
          <span>{dimensions()}</span>
        </div>
        <div role="group" aria-label="Viewport width">
          {sizes.map((option) => (
            <Button
              aria-pressed={size() === option ? "true" : "false"}
              onClick={() => {
                setSize(option);
                post({ type: "engine.width", width: option.width });
              }}
            >
              {icon(option.icon)}
              {option.name}
            </Button>
          ))}
        </div>
      </div>
      <div class="workspace">
        <Show
          when={components()}
          fallback={
            <>
              <div class="panel-heading inspector-bar">
                <h2>Inspector</h2>
                <floor.Controls />
              </div>
              <Show when={floor.mode() !== "edit" && !browsing()}>
                <p class="hint">
                  {!floor.ready()
                    ? "This scene has no editable objects yet. The floor is available in the personal hall."
                    : floor.mode() === "inspect"
                      ? "Click the highlighted floor in the game or choose Floor above."
                      : "Choose Inspect to edit the floor in this scene."}
                </p>
              </Show>
              <Show when={browsing() && floor.mode() !== "edit"}>
                <aside aria-label="Asset library">
                  <div class="panel-heading">
                    <h2>Asset library</h2>
                    <Button onClick={() => setBrowsing(false)}>Close</Button>
                  </div>
                  <floor.library.Browser />
                  <Show when={!floor.library.openDetail()}><p>{floor.library.active()?.label ?? "Select an image to view details."}</p></Show>
                </aside>
              </Show>
              <floor.Panel />
            </>
          }
        >
          <Playground close={() => toggleComponents(false)} />
        </Show>
      </div>
      <footer>
        <Button
          aria-pressed={(browsing() || floor.mode() === "edit") && !components() ? "true" : "false"}
          onClick={() => {
            if (components()) toggleComponents(false);
            if (floor.ready()) {
              setBrowsing(false);
              if (floor.mode() === "edit") floor.close();
              else floor.edit();
            } else setBrowsing(!browsing());
          }}
        >
          Asset library
        </Button>
        <Button
          ref={(el) => {
            componentsButton = el as HTMLButtonElement;
          }}
          aria-expanded={components() ? "true" : "false"}
          aria-controls="components"
          onClick={() => toggleComponents(!components())}
        >
          {icon(Blocks)} Components
        </Button>
      </footer>
    </main>
  );
}

const samples = [
  { label: "Wood", file: "Wood_04-256x256.png" },
  { label: "Brick", file: "Brick_17-128x128.png" },
  { label: "Tile", file: "Tile_06-256x256.png" },
];

function Playground(props: { close: () => void }) {
  const [query, setQuery] = createSignal("");
  const [sample, setSample] = createSignal(samples[0]!);
  const [opacity, setOpacity] = createSignal(100);
  const [tile, setTile] = createSignal(96);
  const [hue, setHue] = createSignal(0);
  function reset() {
    setSample(samples[0]!);
    setOpacity(100);
    setTile(96);
    setHue(0);
  }
  function escape(event: KeyboardEvent) {
    if (event.key === "Escape") props.close();
  }
  window.addEventListener("keydown", escape);
  onCleanup(() => window.removeEventListener("keydown", escape));
  return (
    <aside class="playground" id="components" aria-label="Components">
      <div class="panel-heading">
        <h2>Components</h2>
        <Button aria-label="Close components" onClick={props.close}>
          {icon(X)}
        </Button>
      </div>
      <div class="sample-preview" role="img" aria-label={sample().label + " texture preview"}>
        <div
          style={{
            "background-image": "url(/src/routes/_authed/tour/-assets/" + sample().file + ")",
            "background-size": tile() + "px",
            opacity: opacity() / 100,
            filter: "hue-rotate(" + hue() + "deg)",
          }}
        />
      </div>
      <div class="material-title">
        <span>{sample().file}</span>
        <span>Preview</span>
      </div>
      <div class="sample-block">
        <h3>Button</h3>
        <div role="group" aria-label="Sample material">
          {samples.map((item) => (
            <Button
              aria-pressed={sample() === item ? "true" : "false"}
              onClick={() => setSample(item)}
            >
              {item.label}
            </Button>
          ))}
          <Button disabled>Disabled</Button>
        </div>
      </div>
      <div class="sample-block">
        <div class="panel-heading">
          <h3>Adjustment</h3>
          <Button onClick={reset}>Reset</Button>
        </div>
        <Adjustment
          value={tile()}
          label="Tile size"
          unit="px"
          bounds={[32, 256]}
          step={16}
          change={setTile}
          commit={setTile}
        />
        <Adjustment
          value={opacity()}
          label="Opacity"
          unit="%"
          bounds={[0, 100]}
          step={1}
          change={setOpacity}
          commit={setOpacity}
        />
        <Adjustment
          value={hue()}
          label="Hue"
          unit="°"
          bounds={[0, 360]}
          step={1}
          change={setHue}
          commit={setHue}
        />
      </div>
      <Filter
        label="Sample filter"
        value={sample().label}
        options={samples.map((item) => ({ label: item.label, value: item.label }))}
        change={(value) => {
          setSample(samples.find((item) => item.label === value)!);
        }}
      />
      <Field label="Sample text" value={query()} change={setQuery} />
      <p>These controls affect only the sample above.</p>
    </aside>
  );
}

render(() => <Sidebar />, document.getElementById("engine")!);
