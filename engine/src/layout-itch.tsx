import type { LayoutCredit, Rect } from "../../engine-bridge/layout-types";
import { maxUploadBytes } from "../../engine-bridge/publishing.ts";
import { alphaFootprint } from "../../engine-bridge/alpha-footprint.ts";

import {
  deriveCredit,
  inheritedReview,
  publishingEligible,
  readReview,
  reviewKey,
  type Evidence,
} from "./credits";
import { request, type Asset } from "./library-data";
import type { LayoutBackend } from "../../engine-bridge/layout";
function review(asset: Asset) {
  return inheritedReview(
    readReview(localStorage.getItem(reviewKey(asset.pack!.id, asset.image!.sha256))),
    readReview(localStorage.getItem(reviewKey(asset.pack!.id))),
  );
}

async function layoutCredit(asset: Asset, signal: AbortSignal): Promise<LayoutCredit> {
  const { pack, image } = asset;
  if (!pack || !image) throw new Error("Image metadata is missing.");
  const evidence = await request<Evidence>("evidence", { pack: pack.id }, signal);
  const credit = deriveCredit(asset, evidence, review(asset));
  if (!credit) throw new Error("Image metadata is missing.");
  return {
    packId: pack.id,
    pack: credit.pack,
    image: credit.image,
    originalHash: image.sha256,
    width: image.width,
    height: image.height,
    source: credit.source ?? "",
    creator: credit.creator,
    license: credit.license,
    ...(credit.licenseLink && { licenseLink: credit.licenseLink }),
    attribution: credit.attribution,
    evidence: evidence.revision,
    confirmed: publishingEligible(credit, evidence),
    ...(asset.crop && { crop: asset.crop }),
  };
}

async function selectedBytes(asset: Asset, signal: AbortSignal) {
  const response = await fetch(asset.original, { signal, mode: "same-origin" });
  if (!response.ok) throw new Error("Selected image unavailable.");
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > maxUploadBytes) throw new Error("Select an image up to 3 MiB.");
  return bytes;
}

async function footprintOf(bytes: ArrayBuffer): Promise<Rect> {
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const { width, height } = bitmap;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const data = context.getImageData(0, 0, width, height).data;
  const rows = Array.from({ length: height }, (_, y) => {
    const row = new Uint8Array(width);
    for (let x = 0; x < width; x++) row[x] = data[(y * width + x) * 4 + 3]!;
    return row;
  });
  return alphaFootprint(rows, width, height);
}

export async function prepareItch(asset: Asset, signal: AbortSignal) {
  const [credit, bytes] = await Promise.all([
    layoutCredit(asset, signal),
    selectedBytes(asset, signal),
  ]);
  const footprint = await footprintOf(bytes);
  return {
    footprint,
    async upload(backend: LayoutBackend) {
      signal.throwIfAborted();
      return { ...(await backend.upload(bytes, credit, footprint)), credit };
    },
  };
}
