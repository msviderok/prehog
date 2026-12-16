/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, For, Show, onCleanup } from "solid-js";
import { Undo2, Redo2, RotateCcw, Star, ExternalLink, Copy, History, TriangleAlert } from "lucide";
import { original, type Material } from "../../engine-bridge";
import type { HallApi } from "../../engine-bridge/hall";
import { tileGrid, tileSizes } from "../../engine-bridge/tiles";
import { createLibrary } from "./library";
import { publishing } from "./publishing";
import { pickableLicenses } from "./logic/attribution";
import { emptyHistory, record, undo, redo } from "./logic/history";
import { Button } from "./components/ui/Button";
import { Action, icon, ScrollArea, Section, Select } from "./components/ui/Controls";
import { Adjustment } from "./components/ui/Adjustment";
import { sourceLink } from "./credits";

export function floorEditor(hall: HallApi | null) {
  const [preview, setPreview] = createSignal<Material>();
  const [error, setError] = createSignal("");
  const [comparing, setComparing] = createSignal(false);
  const [history, setHistory] = createSignal(emptyHistory<Material>());
  const abort = new AbortController();
  let sequence = 0;
  onCleanup(() => {
    sequence++;
    abort.abort();
    hall?.highlight(null);
    hall?.clear();
  });
  function apply(m: Material) {
    const id = ++sequence;
    void hall?.apply(m).then((ok) => {
      if (id === sequence && !ok)
        setError(
          "Couldn’t load " +
            (library.assets().get(m.name)?.label ?? m.name) +
            ". Kept the previous texture.",
        );
    });
  }
  function kept(): Material {
    return remote.kept();
  }
  function keep(m: Material, remember = true) {
    if (remember) setHistory((h) => record(h, kept()));
    setPreview(undefined);
    setComparing(false);
    remote.keep(m);
    library.remember(m.name);
    apply(m);
  }
  function restore() {
    if (preview() || comparing()) apply(kept());
    setPreview(undefined);
    setComparing(false);
  }
  function change(m: Material) {
    setError("");
    setPreview(m);
    if (!comparing()) apply(m);
  }
  function compare(active: boolean) {
    setComparing(active);
    apply(active ? kept() : (preview() ?? kept()));
  }
  function travel(back: boolean) {
    const result = (back ? undo : redo)(history(), kept());
    if (result) {
      setHistory(result.history);
      keep(result.value, false);
    }
  }
  const library = createLibrary({
    textures: () => hall?.textures ?? [],
    material: kept,
    keep: (name) => keep({ ...kept(), name }),
    preview: (name) => change({ ...kept(), name }),
    restore,
    previewed: () => preview()?.name,
    error,
  });
  const remote = publishing(hall, (name) => library.assets().get(name), apply, library.ready);
  const asset = library.selectedAsset;
  const fav = () => library.favorites().includes(kept().name);
  function sheet() {
    const a = asset();
    if (!a?.image || !a.pack) return;
    const parent = library.assets().get("local:" + a.pack.id + ":" + a.image.sha256);
    if (!parent || parent.crop) return;
    const { width: w, height: h } = a.image;
    if (
      w === h &&
      !/sprite[-_ ]?sheet|tileset|tilemap|atlas/i.test(parent.path + " " + a.pack.title)
    )
      return;
    const size =
      tileSizes.find((n) => {
        const g = tileGrid(w, h, n);
        return g.columns <= 16 && g.rows <= 16;
      }) ?? 64;
    return { parent, w, h, size, ...tileGrid(w, h, size) };
  }
  function Inspector() {
    return (
      <Show
        when={hall}
        fallback={
          <>
            <p class="empty">No editable objects in this scene.</p>
            <p class="empty">The floor is editable in the personal hall.</p>
          </>
        }
      >
        <div class="obj" style={{ "box-sizing": "border-box" }}>
          <Select
            label="Selected object · click it in the game"
            value="Floor"
            items={["Floor"]}
            change={() => {}}
          />
          <Action
            tip="Undo"
            hint="⌘Z"
            data-size="icon"
            data-variant="ghost"
            disabled={!history().past.length}
            onClick={() => travel(true)}
          >
            {icon(Undo2)}
          </Action>
          <Action
            tip="Redo"
            hint="⇧⌘Z"
            data-size="icon"
            data-variant="ghost"
            disabled={!history().future.length}
            onClick={() => travel(false)}
          >
            {icon(Redo2)}
          </Action>
          <Action
            tip="Reset to original floor"
            data-size="icon"
            data-variant="ghost"
            onClick={() => keep(original)}
          >
            {icon(RotateCcw)}
          </Action>
          <Action
            tip={fav() ? "Remove from favorites" : "Add to favorites"}
            hint="F"
            data-size="icon"
            data-variant="ghost"
            aria-pressed={fav() ? "true" : "false"}
            onClick={() => library.favorite(kept().name)}
          >
            {icon(Star)}
          </Action>
        </div>
        <ScrollArea class="rscroll">
          <Section id="appearance" title="Appearance">
            <div class="tex">
              <img src={asset()?.src} alt="" />
              <div>
                <b>{asset()?.label ?? kept().name}</b>
                <small>
                  {asset()?.pack &&
                    [asset()?.pack?.title, remote.review()?.license ?? "license unknown"].join(
                      " · ",
                    )}
                </small>
              </div>
              <div class="tex-actions">
                <Action
                  tip="Open source page"
                  data-variant="ghost"
                  data-size="icon-sm"
                  disabled={!sourceLink(asset()?.pack?.source)}
                  onClick={() =>
                    window.open(sourceLink(asset()?.pack?.source), "_blank", "noopener")
                  }
                >
                  {icon(ExternalLink)}
                </Action>
                <Action
                  tip="Copy asset path"
                  data-variant="ghost"
                  data-size="icon-sm"
                  onClick={() => void navigator.clipboard.writeText(asset()?.path ?? kept().name)}
                >
                  {icon(Copy)}
                </Action>
              </div>
            </div>
            <Show when={sheet()}>
              {(s) => (
                <div
                  class="sheet"
                  style={{
                    "--cols": s().columns,
                    "--rows": s().rows,
                    "aspect-ratio": s().w + " / " + s().h,
                  }}
                >
                  <img src={s().parent.original} alt={s().parent.label + " sprite sheet"} />
                  <div class="cells">
                    <For each={Array.from({ length: s().columns * s().rows }, (_, i) => i)}>
                      {(n) => {
                        const crop = () => ({
                          size: s().size,
                          x: (n % s().columns) * s().size,
                          y: Math.floor(n / s().columns) * s().size,
                        });
                        return (
                          <Button
                            class="cell"
                            aria-label={"Tile " + (n + 1)}
                            aria-pressed={
                              asset()?.crop?.x === crop().x &&
                              asset()?.crop?.y === crop().y &&
                              asset()?.crop?.size === crop().size
                                ? "true"
                                : "false"
                            }
                            onClick={() =>
                              void library
                                .useTile(s().parent, crop(), abort.signal)
                                .catch((e) => setError(String(e)))
                            }
                          />
                        );
                      }}
                    </For>
                  </div>
                </div>
              )}
            </Show>
            <div>
              <For each={["tile", "opacity", "hue"] as const}>
                {(field) => (
                  <Adjustment
                    field={field}
                    value={(preview() ?? kept())[field]}
                    change={(v) => change({ ...kept(), [field]: v })}
                    commit={(v) => keep({ ...kept(), [field]: v })}
                  />
                )}
              </For>
            </div>
          </Section>
        </ScrollArea>
        <Section id="live" title="Live">
          <Show when={remote.needs()}>
            <div class="licfix">
              <span>{icon(TriangleAlert)}License</span>
              <Select
                label="Pick license…"
                value=""
                items={pickableLicenses}
                change={(v) => void remote.license(v)}
              />
            </div>
          </Show>
          <p class="credit">
            <b>Credits</b>{" "}
            {[asset()?.pack?.title, asset()?.pack?.creator].filter(Boolean).join(" — ")}
            {asset()?.pack && " · " + (remote.review()?.license ?? "license unknown")}{" "}
            {remote.plus() && (
              <span class="badge" data-tone="accent">
                +1 on publish
              </span>
            )}
          </p>
          <Show
            when={hall?.publishing}
            fallback={<p class="empty">Publishing needs an admin session.</p>}
          >
            <div class="revs">
              <For each={remote.rows()}>
                {(row) => {
                  const entry = () => remote.lookupRevision(row.revision);
                  const name = () => {
                    const m = entry()?.material;
                    return m
                      ? (library.assets().get(m.name)?.image?.file.split("/").pop() ??
                          (!entry()?.pack ? m.name : undefined))
                      : undefined;
                  };
                  return (
                    <div class="rev">
                      <b>rev {row.revision}</b>
                      <span>
                        {[
                          name(),
                          new Date(row.date).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          }),
                          row.restoredFrom ? "from " + row.restoredFrom : undefined,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      <Show
                        when={row.revision === remote.head()}
                        fallback={
                          <Action
                            tip={"Restore rev " + row.revision + " to live"}
                            data-variant="ghost"
                            data-size="icon-sm"
                            onClick={() => void remote.publish(row.revision)}
                          >
                            {icon(History)}
                          </Action>
                        }
                      >
                        <span class="badge" data-tone="accent">
                          Live
                        </span>
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>
          </Show>
        </Section>
      </Show>
    );
  }
  return { library, Inspector, remote, restore, travel, compare, comparing };
}
