import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { type Crop, cropAt, fitsCrop, tileGrid, tileSizes } from "../../engine-bridge/tiles.ts";
import type { Material } from "../../engine-bridge";
import { Button } from "./components/ui/Button";
import { Field, Filter } from "./components/ui/Field";
import {
  completeReview,
  deriveCredit,
  inheritedReview,
  publishingEligible,
  readReview,
  reviewKey,
  sourceLink,
  type Evidence,
  type Review,
} from "./credits";
import { request, type Asset } from "./library-data";

const cropText = ({ x, y, size }: Crop) => `Crop ${size} × ${size} at ${x}, ${y}`;

export function AssetDetail(props: {
  asset: Asset;
  parent: Asset;
  assigned: Asset | undefined;
  material: Material | undefined;
  back: () => void;
  useTile: (asset: Asset, crop: Crop, signal: AbortSignal) => Promise<boolean>;
}) {
  const pack = props.parent.pack!;
  const image = props.parent.image!;
  const cancel = new AbortController();
  onCleanup(() => cancel.abort());
  const [tab, setTab] = createSignal("Tiles");
  const [size, setSize] = createSignal<Crop["size"]>(props.asset.crop?.size ?? 32);
  const [point, setPoint] = createSignal({
    x: props.asset.crop?.x ?? 0,
    y: props.asset.crop?.y ?? 0,
  });
  const [bitmap, setBitmap] = createSignal<HTMLImageElement>();
  const [imageError, setImageError] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [tileMessage, setTileMessage] = createSignal("");
  const [evidenceByPack, setEvidenceByPack] = createSignal<Record<string, Evidence>>({});
  const [evidenceError, setEvidenceError] = createSignal(false);
  const initial = storedReviews();
  const [packReview, setPackReview] = createSignal(() => initial?.pack);
  const [imageReview, setImageReview] = createSignal(() => initial?.image);
  const [scope, setScope] = createSignal<"pack" | "image">(
    initial?.image !== undefined ? "image" : "pack",
  );
  const defaults = (): Review => ({ creator: pack.creator ?? "", license: "", attribution: "" });
  const [draft, setDraft] = createSignal<Review>(defaults);
  const [dirty, setDirty] = createSignal(false);
  const [storageError, setStorageError] = createSignal(!initial);
  const evidence = () => evidenceByPack()[pack.id];
  const entries = () =>
    (evidence()?.licenseEvidence.length ?? 0) + (evidence()?.notices.length ?? 0);
  const multiple = () => (evidence()?.notices.length ?? 0) > 1;
  const activeReview = () => inheritedReview(imageReview(), packReview());
  const reviewed = () => !!evidence() && activeReview()?.evidence === evidence()?.revision;
  let body!: HTMLDivElement;
  let back!: HTMLButtonElement;
  let sheet!: HTMLCanvasElement;
  let isolated!: HTMLCanvasElement;

  const original = new Image();
  function reloadDraft(target = scope(), proof = evidence(), saved = storedReviews()) {
    const record = target === "image" ? inheritedReview(saved?.image, saved?.pack) : saved?.pack;
    setDraft(record && record.evidence === proof?.revision ? record : defaults());
    setDirty(false);
  }

  function storedReviews() {
    try {
      return {
        pack: readReview(localStorage.getItem(reviewKey(pack.id))),
        image: readReview(localStorage.getItem(reviewKey(pack.id, image.sha256))),
      };
    } catch {
      return undefined;
    }
  }

  function syncReviews() {
    const saved = storedReviews();
    setPackReview(saved?.pack);
    setImageReview(saved?.image);
    const target = saved?.image !== undefined ? "image" : "pack";
    setScope(target);
    setStorageError(!saved);
    reloadDraft(target, evidence(), saved);
  }
  const evidenceRequests = new Set<string>();
  createEffect(
    () => props.assigned?.pack?.id,
    (activePack) => {
      for (const id of [pack.id, activePack]) {
        if (!id || evidenceRequests.has(id)) continue;
        evidenceRequests.add(id);
        void request<Evidence>("evidence", { pack: id }, cancel.signal).then(
          (value) => {
            if (cancel.signal.aborted) return;
            setEvidenceByPack((before) => ({ ...before, [id]: value }));
            if (id === pack.id && !dirty()) reloadDraft(scope(), value);
          },
          () => {
            if (id === pack.id && !cancel.signal.aborted) setEvidenceError(true);
          },
        );
      }
    },
  );

  function confirm() {
    if (!canConfirm()) return;
    const input = draft();
    const next = {
      creator: input.creator.trim(),
      license: input.license.trim(),
      attribution: input.attribution.trim(),
      evidence: evidence()!.revision,
    };
    try {
      localStorage.setItem(
        reviewKey(pack.id, scope() === "image" ? image.sha256 : undefined),
        JSON.stringify(next),
      );
      setStorageError(false);
      syncReviews();
    } catch {
      setStorageError(true);
    }
  }

  function inherit() {
    try {
      localStorage.removeItem(reviewKey(pack.id, image.sha256));
      setStorageError(false);
      syncReviews();
    } catch {
      setStorageError(true);
    }
  }

  const canConfirm = () =>
    !!evidence() && !evidence()?.truncated && !!entries() && completeReview(draft());
  const credit = () => {
    const asset = props.assigned;
    if (!asset?.pack || !asset.image) return undefined;
    const proof = evidenceByPack()[asset.pack.id];
    try {
      const samePack = asset.pack.id === pack.id;
      const override =
        samePack && asset.image.sha256 === image.sha256
          ? imageReview()
          : readReview(localStorage.getItem(reviewKey(asset.pack.id, asset.image.sha256)));
      const packRecord = samePack
        ? packReview()
        : readReview(localStorage.getItem(reviewKey(asset.pack.id)));
      const record = inheritedReview(override, packRecord);
      return deriveCredit(asset, props.material, proof, record);
    } catch {
      return deriveCredit(asset, props.material, proof, undefined);
    }
  };
  const ready = () =>
    publishingEligible(credit(), evidenceByPack()[props.assigned?.pack?.id ?? ""]);
  const selection = () => {
    const source = bitmap();
    if (!source) return undefined;
    const crop = { ...point(), size: size() };
    return fitsCrop(crop, source.naturalWidth, source.naturalHeight) ? crop : undefined;
  };

  function changeTab(next: string) {
    setTab(next);
    body.scrollTop = 0;
  }
  function move(column: number, row: number) {
    const source = bitmap();
    if (!source || busy()) return;
    const crop = cropAt(column, row, size(), source.naturalWidth, source.naturalHeight);
    if (crop) setPoint({ x: crop.x, y: crop.y });
    setTileMessage("");
  }
  const arrows: Record<string, readonly [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  async function apply() {
    const crop = selection();
    if (!crop || busy()) return;
    setBusy(true);
    setTileMessage("");
    try {
      const saved = await props.useTile(props.parent, crop, cancel.signal);
      if (!saved && !cancel.signal.aborted) setTileMessage("Could not save locally");
    } catch (error) {
      if (!cancel.signal.aborted)
        setTileMessage(error instanceof Error ? error.message : "Image unavailable");
    } finally {
      if (!cancel.signal.aborted) setBusy(false);
    }
  }

  createEffect(
    () => [bitmap(), selection(), tab()] as const,
    ([source, crop, activeTab]) => {
      if (!source || activeTab !== "Tiles") return;
      const w = source.naturalWidth;
      const h = source.naturalHeight;
      const scale = 512 / Math.max(w, h);
      sheet.width = Math.max(1, Math.round(w * scale));
      sheet.height = Math.max(1, Math.round(h * scale));
      sheet.style.aspectRatio = `${w} / ${h}`;
      const context = sheet.getContext("2d")!;
      context.imageSmoothingEnabled = false;
      context.drawImage(source, 0, 0, sheet.width, sheet.height);
      if (!crop) return;
      const sx = sheet.width / w;
      const sy = sheet.height / h;
      const { columns, rows } = tileGrid(w, h, crop.size);
      const tokens = getComputedStyle(sheet);
      context.strokeStyle = tokens.getPropertyValue("--border");
      context.beginPath();
      // Skip subpixel lines on very large sheets.
      for (let col = 1; col <= columns && crop.size * sx >= 1; col++) {
        const x = col * crop.size * sx;
        context.moveTo(x, 0);
        context.lineTo(x, sheet.height);
      }
      for (let row = 1; row <= rows && crop.size * sy >= 1; row++) {
        const y = row * crop.size * sy;
        context.moveTo(0, y);
        context.lineTo(sheet.width, y);
      }
      context.stroke();
      context.strokeStyle = tokens.getPropertyValue("--chart-1");
      context.lineWidth = 3;
      context.strokeRect(
        crop.x * sx + 1.5,
        crop.y * sy + 1.5,
        Math.max(0, crop.size * sx - 3),
        Math.max(0, crop.size * sy - 3),
      );
      isolated.width = isolated.height = crop.size;
      isolated
        .getContext("2d")!
        .drawImage(source, crop.x, crop.y, crop.size, crop.size, 0, 0, crop.size, crop.size);
    },
  );
  original.src = props.parent.original;
  void original.decode().then(
    () => {
      if (cancel.signal.aborted) return;
      const { naturalWidth: w, naturalHeight: h } = original;
      if (
        !props.asset.crop &&
        !fitsCrop({ x: 0, y: 0, size: size() }, w, h) &&
        Math.min(w, h) >= 16
      )
        setSize(16);
      setBitmap(original);
    },
    () => {
      if (!cancel.signal.aborted) setImageError(true);
    },
  );
  queueMicrotask(() => back?.focus());

  const selectedCrop = () =>
    props.assigned?.pack?.id === pack.id && props.assigned.image?.sha256 === image.sha256
      ? props.assigned.crop
      : undefined;
  const fields = [
    ["creator", "Creator"],
    ["license", "License"],
    ["attribution", "Required attribution"],
  ] as const;

  return (
    <section class="asset-detail" aria-label="Tiles & credits">
      <header>
        <strong>Asset library</strong>
        <span class="asset-detail-flag" role="status">
          {dirty() ? "Unsaved changes" : reviewed() ? "Reviewed" : "Needs review"}
        </span>
        <Button
          ref={(element) => {
            back = element as HTMLButtonElement;
          }}
          onClick={props.back}
        >
          Back
        </Button>
      </header>
      <div class="asset-detail-fields">
        <span class="field" title={pack.title} aria-label={"Pack: " + pack.title}>
          {pack.title}
        </span>
        <span class="field" title={image.file} aria-label={"Image: " + image.file}>
          {image.file}
        </span>
      </div>
      <div class="asset-detail-row asset-detail-tabs" role="group" aria-label="Asset detail">
        <For each={["Tiles", "Credits"]}>
          {(name) => (
            <Button
              aria-pressed={tab() === name ? "true" : "false"}
              onClick={() => changeTab(name)}
            >
              {name}
            </Button>
          )}
        </For>
      </div>
      <div class="asset-detail-scroll" ref={body}>
        <div hidden={tab() !== "Tiles"}>
          <div class="asset-detail-row" role="group" aria-label="Tile size">
            <h3>Tile size</h3>
            <For each={tileSizes as readonly Crop["size"][]}>
              {(n) => (
                <Button
                  aria-pressed={size() === n ? "true" : "false"}
                  disabled={
                    busy() ||
                    !bitmap() ||
                    Math.min(bitmap()!.naturalWidth, bitmap()!.naturalHeight) < n
                  }
                  onClick={() => {
                    setSize(n);
                    move(0, 0);
                  }}
                >
                  {n} px
                </Button>
              )}
            </For>
          </div>
          <canvas
            class="asset-detail-sheet"
            ref={sheet}
            hidden={!bitmap()}
            tabindex={selection() ? 0 : -1}
            aria-label="Tile picker, use arrow keys to move"
            aria-describedby="asset-detail-caption"
            onClick={(event) => {
              const rect = sheet.getBoundingClientRect();
              const source = bitmap();
              if (!source || !selection()) return;
              move(
                (((event.clientX - rect.left) / rect.width) * source.naturalWidth) / size(),
                (((event.clientY - rect.top) / rect.height) * source.naturalHeight) / size(),
              );
              sheet.focus();
            }}
            onKeyDown={(event) => {
              if (!Object.hasOwn(arrows, event.key) || !selection()) return;
              event.preventDefault();
              const [dx, dy] = arrows[event.key]!;
              move(point().x / size() + dx, point().y / size() + dy);
            }}
          />
          <div class="asset-detail-row">
            <canvas
              class="asset-detail-crop"
              ref={isolated}
              hidden={!selection()}
              aria-hidden="true"
            />
            <div class="asset-detail-caption" id="asset-detail-caption" role="status">
              <Show when={selection()}>
                {(crop) => (
                  <>
                    Column {crop().x / crop().size + 1} · Row {crop().y / crop().size + 1}
                    <br />
                    {crop().size} × {crop().size} px
                  </>
                )}
              </Show>
            </div>
            <Button
              data-detail-action
              disabled={!selection() || busy()}
              onClick={() => void apply()}
            >
              Use tile
            </Button>
          </div>
          <small class="asset-detail-note" role="status">
            {tileMessage() ||
              (imageError()
                ? "Image unavailable"
                : !bitmap()
                  ? "Loading image…"
                  : !selection()
                    ? "No complete tiles"
                    : selectedCrop()
                      ? "Selected · " + cropText(selectedCrop()!)
                      : "Select a tile with the pointer or arrow keys.")}
          </small>
          <hr />
        </div>
        <div hidden={tab() !== "Credits"}>
          <div class="asset-detail-row">
            <h3>Attribution</h3>
            <Show when={sourceLink(pack.source)}>
              {(url) => (
                <a href={url()} target="_blank" rel="noopener noreferrer">
                  View source ↗
                </a>
              )}
            </Show>
          </div>
          <details>
            <summary>
              License evidence ({entries()}){multiple() ? " · Check multiple notices" : ""}
            </summary>
            <Show
              when={evidence()}
              fallback={
                <p>
                  {evidenceError() ? "Credit evidence unavailable" : "Loading credit evidence…"}
                </p>
              }
            >
              {(proof) => (
                <>
                  <For each={proof().licenseEvidence}>{(line) => <p>{line}</p>}</For>
                  <For each={proof().notices}>
                    {(notice) => (
                      <>
                        <strong>{notice.name}</strong>
                        <p>{notice.text}</p>
                      </>
                    )}
                  </For>
                  <Show when={proof().truncated}>
                    <p>Credit evidence is incomplete.</p>
                  </Show>
                </>
              )}
            </Show>
          </details>
          <form onSubmit={(event) => event.preventDefault()}>
            <label>
              Apply to
              <Filter
                label="Apply to"
                value={scope()}
                options={[
                  { value: "pack", label: "Entire pack" },
                  { value: "image", label: "This image only" },
                ]}
                change={(value) => {
                  const target = value === "image" ? "image" : "pack";
                  setScope(target);
                  reloadDraft(target);
                }}
              />
            </label>
            <For each={fields}>
              {([name, label]) => (
                <label>
                  {label}
                  <Field
                    label={label}
                    value={draft()[name]}
                    maxlength={8192}
                    required
                    placeholder={name === "attribution" ? "Enter credit text or None" : false}
                    change={(value) => {
                      setDraft((before) => ({ ...before, [name]: value }));
                      setDirty(true);
                    }}
                  />
                </label>
              )}
            </For>
            <div class="asset-detail-row">
              <Button type="button" data-detail-action disabled={!canConfirm()} onClick={confirm}>
                Confirm rights &amp; credits
              </Button>
              <Button type="button" hidden={scope() !== "image"} onClick={inherit}>
                Use pack defaults
              </Button>
            </div>
          </form>
          <Show when={credit()}>
            {(record) => (
              <p class="asset-detail-credit">
                {[record().pack, record().image, record().creator].filter(Boolean).join(" · ")}
                <Show when={record().license}>
                  <>
                    {" · "}
                    <Show when={record().licenseLink} fallback={record().license}>
                      {(url) => (
                        <a href={url()} target="_blank" rel="noopener noreferrer">
                          {record().license}
                        </a>
                      )}
                    </Show>
                  </>
                </Show>
                {[
                  record().attribution,
                  record().crop && cropText(record().crop!),
                  record().edits &&
                    `Tile size ${record().edits!.tile} px · Opacity ${record().edits!.opacity}% · Hue ${record().edits!.hue}°`,
                ]
                  .filter(Boolean)
                  .map((part) => " · " + part)}
                <Show when={record().source}>
                  {(url) => (
                    <>
                      {" · "}
                      <a href={url()} target="_blank" rel="noopener noreferrer">
                        {url()}
                      </a>
                    </>
                  )}
                </Show>
              </p>
            )}
          </Show>
        </div>
      </div>
      <footer>
        <strong role="status">
          {storageError()
            ? "Could not save locally"
            : dirty()
              ? "Review pending"
              : ready()
                ? "Credits confirmed"
                : "Publishing blocked"}
        </strong>
        <Button onClick={() => changeTab(tab() === "Tiles" ? "Credits" : "Tiles")}>
          {tab() === "Tiles" ? "Review credits" : "Back to tiles"}
        </Button>
      </footer>
    </section>
  );
}
