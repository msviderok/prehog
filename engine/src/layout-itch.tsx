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
  type Review,
} from "./credits";
import { request, type Asset } from "./library-data";
import type { LayoutBackend } from "../../engine-bridge/layout";
function review(asset: Asset) {
  return inheritedReview(
    readReview(localStorage.getItem(reviewKey(asset.pack!.id, asset.image!.sha256))),
    readReview(localStorage.getItem(reviewKey(asset.pack!.id))),
  );
}

function layoutCredit(asset: Asset, evidence: Evidence): LayoutCredit {
  const { pack, image } = asset;
  if (!pack || !image) throw new Error("Image metadata is missing.");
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
  const [evidence, bytes] = await Promise.all([
    request<Evidence>("evidence", { pack: asset.pack!.id }, signal),
    selectedBytes(asset, signal),
  ]);
  const footprint = await footprintOf(bytes);
  const credit = () => layoutCredit(asset, evidence);
  return {
    footprint,
    credit,
    evidence: [...evidence.licenseEvidence, ...evidence.notices.map(({ text }) => text)],
    /** For the whole pack, so it is asked once. False when these rights don't allow using it. */
    confirm(review: Review) {
      const { image, pack } = asset;
      const answer = JSON.stringify({ ...review, evidence: evidence.revision });
      localStorage.removeItem(reviewKey(pack!.id, image!.sha256));
      localStorage.setItem(reviewKey(pack!.id), answer);
      return credit().confirmed;
    },
    async upload(backend: LayoutBackend) {
      signal.throwIfAborted();
      const confirmed = credit();
      return { ...(await backend.upload(bytes, confirmed, footprint)), credit: confirmed };
    },
  };
}
