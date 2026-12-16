// THROWAWAY spike: Solid 2 editor in a shadow root on the game page. Deleted after the spike.
import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { Button } from "@ui-sdk/solid/button";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipShortcut } from "@ui-sdk/solid/tooltip";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectList, SelectItem, SelectItemText } from "@ui-sdk/solid/select";
import { Input } from "@ui-sdk/solid/input";
import { Adjustment } from "../src/components/ui/Adjustment";
import css from "../src/styles/editor.css?inline";

export function mount(hostEl: HTMLElement, floor: HTMLElement, textures: { name: string; src: string }[]) {
  const shadow = hostEl.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = css.replaceAll(":root", ":host") + `
    :host{all:initial;position:fixed;top:0;right:0;bottom:0;width:320px;z-index:50;display:block}
    .spike{height:100%;display:grid;align-content:start;gap:10px;padding:12px;background:var(--card);color:var(--foreground);font:500 .75rem/1.5 var(--font-sans)}
    .menu{background:var(--popover);border:1px solid var(--border);padding:4px;z-index:60}
    .menu [role=option]{padding:4px 8px}.menu [data-highlighted]{background:var(--accent)}
    .tip{pointer-events:none;background:var(--foreground);color:var(--background);padding:4px 8px;font-size:11px}`;
  const fonts = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((m) => m[0]).join("\n");
  const fontStyle = document.createElement("style"); fontStyle.textContent = fonts; document.head.append(fontStyle);
  const root = document.createElement("div"); root.className = "spike";
  const layer = document.createElement("div");
  shadow.append(style, root, layer);
  // keys from the editor never reach the game's window listeners
  hostEl.addEventListener("keydown", (e) => e.stopPropagation());
  hostEl.addEventListener("keyup", (e) => e.stopPropagation());
  const [mode, setMode] = createSignal<"edit" | "play">("edit");
  const [log, setLog] = createSignal<string[]>([]);
  const note = (s: string) => setLog((l) => [...l, s]);
  (window as any).spike = { mode, setMode, log };
  // edit mode: block game keys (capture at window), backtick toggles in both modes
  const gate = (e: KeyboardEvent) => {
    if (e.composedPath().includes(hostEl)) return;
    if (e.key === "`") { e.stopImmediatePropagation(); e.preventDefault(); if (e.type === "keydown") setMode(mode() === "edit" ? "play" : "edit"); return; }
    if (mode() === "edit") { e.stopImmediatePropagation(); if (e.type === "keydown") note("edit-blocked:" + e.key); }
  };
  window.addEventListener("keydown", gate, true);
  window.addEventListener("keyup", gate, true);
  const [tile, setTile] = createSignal(256);
  const [tex, setTex] = createSignal(textures[0]?.name ?? "");
  const apply = (name: string, size = tile()) => {
    const t = textures.find((x) => x.name === name); if (!t) return;
    floor.style.setProperty("--pp-img-wood", `url("${t.src}")`); floor.style.setProperty("--floor-tile", size + "px");
    note("applied:" + name + "@" + size);
  };
  render(() => (
    <>
      <Tooltip container={layer} delay={300}>
        <TooltipTrigger render={(p: any) => <Button {...p} class="button" data-testid="apply" onClick={() => { setTex(textures[3]!.name); apply(textures[3]!.name); }}>Apply</Button>} />
        <TooltipContent class="tip">Apply texture <TooltipShortcut>⌘K</TooltipShortcut></TooltipContent>
      </Tooltip>
      <Select<string> container={layer} value={tex()} onValueChange={(v) => { if (v) { setTex(v); apply(v); } }}>
        <SelectTrigger class="field" data-testid="select"><SelectValue /></SelectTrigger>
        <SelectContent class="menu"><SelectList>{textures.slice(0, 5).map((t) => <SelectItem value={t.name}><SelectItemText>{t.name}</SelectItemText></SelectItem>)}</SelectList></SelectContent>
      </Select>
      <Adjustment label="Tile size" unit="px" value={tile()} bounds={[32, 512]} step={16} change={(v) => setTile(v)} commit={(v) => { setTile(v); apply(tex(), v); }} />
      <Input class="field" data-testid="search" placeholder="Search" />
      <p data-testid="mode">mode: {mode()}</p>
    </>
  ), root);
}
