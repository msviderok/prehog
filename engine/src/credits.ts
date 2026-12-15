import { completeReview, licenseLink, publishableLicense, sourceLink } from "../../engine-bridge/publishing.ts";
export { completeReview, sourceLink };
import type { Material } from "../../engine-bridge/index.ts";
import type { Asset } from "./library-data.ts";

export type Review = { creator: string; license: string; attribution: string };
export type Evidence = {
  revision: string;
  licenseEvidence: string[];
  notices: { name: string; text: string }[];
  truncated: boolean;
};
type Reviewed = Review & { evidence: string };
export type Credit = {
  pack: string;
  image: string;
  creator: string;
  source?: string;
  license: string;
  licenseLink?: string;
  attribution: string;
  crop?: Asset["crop"];
  edits?: Omit<Material, "name">;
  confirmed: boolean;
};

export const reviewPrefix = "prehog.library.review.v1.";

export function reviewKey(pack: string, hash?: string) {
  return reviewPrefix + pack + (hash ? "." + hash : "");
}

// A corrupt override blocks inheritance until the user replaces or removes it.
export function readReview(value: string | null): Reviewed | null | undefined {
  if (value === null) return undefined;
  try {
    const r = JSON.parse(value);
    if (
      r &&
      [r.creator, r.license, r.attribution, r.evidence].every(
        (value) => typeof value === "string" && value.length <= 8192,
      ) &&
      /^[0-9a-f]{64}$/.test(r.evidence)
    )
      return r;
  } catch {}
  return null;
}

export function inheritedReview(
  override: ReturnType<typeof readReview>,
  pack: ReturnType<typeof readReview>,
) {
  return override === undefined ? pack : override;
}

export function deriveCredit(
  asset: Asset | undefined,
  material: Material | undefined,
  evidence: Evidence | undefined,
  review: Reviewed | null | undefined,
): Credit | undefined {
  if (!asset?.pack || !asset.image) return undefined;
  const current = review && evidence?.revision === review.evidence ? review : undefined;
  return {
    pack: asset.pack.title,
    image: asset.image.file,
    creator: current?.creator ?? asset.pack.creator ?? "",
    source: sourceLink(asset.pack.source),
    license: current?.license ?? "",
    licenseLink: licenseLink(current?.license ?? ""),
    attribution: current?.attribution ?? "",
    crop: asset.crop,
    edits:
      material?.name === asset.name
        ? { tile: material.tile, opacity: material.opacity, hue: material.hue }
        : undefined,
    confirmed: !!current,
  };
}

export function publishingEligible(credit: Credit | undefined, evidence: Evidence | undefined) {
  return (
    !!credit?.confirmed &&
    !!credit.source &&
    !!credit.pack &&
    !!credit.image &&
    !!evidence &&
    !evidence.truncated &&
    (!!evidence.licenseEvidence.length || !!evidence.notices.length) &&
    completeReview(credit) &&
    publishableLicense(credit.license)
  );
}
