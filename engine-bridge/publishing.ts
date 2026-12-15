import type { Material } from "./index";
import type { Crop } from "./tiles";

export type Settings = Omit<Material, "name">;
export type PublishedFloor = {
  settings: Settings;
  asset: { kind: "bundled"; name: string } | { kind: "upload"; url: string };
};
export type FloorCredit = {
  packId: string;
  pack: string;
  image: string;
  originalHash: string;
  width: number;
  height: number;
  source: string;
  creator: string;
  license: string;
  licenseLink?: string;
  attribution: string;
  evidence: string;
  confirmed: true;
  crop?: Crop;
};
export type DraftInput = {
  material: Material;
  credit?: FloorCredit;
};
export type Draft = DraftInput & { version: number; updatedAt: number };
export type HistoryRow = {
  revision: number;
  date: number;
  restoredFrom?: number;
};
export type PublishingState = {
  uploadConfigured: boolean;
  draft: Draft | null;
  head: number;
};
export type PublishingOperations = {
  state: { args: Record<string, never>; result: PublishingState };
  history: { args: { before?: number }; result: HistoryRow[] };
  load: { args: { version: number }; result: Draft };
  save: { args: { input: DraftInput; expectedDraft: number; bytes?: ArrayBuffer }; result: Draft };
  publish: {
    args: { input: DraftInput; expectedDraft: number; expectedHead: number; confirmed: true };
    result: number;
  };
  rollback: { args: { revision: number; expectedHead: number; confirmed: true }; result: number };
};
export type PublishingMethod = keyof PublishingOperations;
export type PublishingTransport = {
  [M in PublishingMethod]: (args: PublishingOperations[M]["args"]) => Promise<PublishingOperations[M]["result"]>;
};
export type PublishingRequest = {
  [M in PublishingMethod]: { type: "publishing.request"; id: number; method: M; args: PublishingOperations[M]["args"] };
}[PublishingMethod];

export const maxFloorBytes = 3 * 1024 * 1024;
export const historyPageSize = 30;

export function sameDraft(left: DraftInput, right: DraftInput) {
  function sortKeys(_key: string, value: unknown) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
  }
  return JSON.stringify({ material: left.material, credit: left.credit }, sortKeys) ===
    JSON.stringify({ material: right.material, credit: right.credit }, sortKeys);
}

export function isUploadUrl(value: string) {
  return /^https:\/\/[a-z0-9-]+\.ufs\.sh\/f\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(value);
}

const unknownTerms = /^(?:unknown|unconfirmed|uncertain|pending|tbd|n\/?a|none|\?+)(?:\b|$)/i;
const restrictive = /\b(?:all rights reserved|no derivatives|non[- ]commercial|cc[ -]by[ -](?:nc|nd)\b)/i;

export function completeReview(review: { creator: string; license: string; attribution: string }) {
  return (
    !!review.creator.trim() &&
    !unknownTerms.test(review.creator.trim()) &&
    !!review.license.trim() &&
    !unknownTerms.test(review.license.trim()) &&
    !review.license.includes("?") &&
    !!review.attribution.trim() &&
    !/^(?:unknown|unconfirmed|uncertain|pending|tbd|\?+)$/i.test(review.attribution.trim())
  );
}

export function publishableLicense(license: string) {
  return !restrictive.test(license);
}

export function sourceLink(value: string | null | undefined) {
  return value && /^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+\/?$/.test(value) ? value : undefined;
}

export function licenseLink(license: string) {
  const normalized = license.trim().toUpperCase();
  if (/^CC0(?: 1\.0)?$/.test(normalized))
    return "https://creativecommons.org/publicdomain/zero/1.0/";
  const cc = /^CC[ -](BY(?:-SA)?)(?: (2\.0|2\.5|3\.0|4\.0))$/.exec(normalized);
  return cc ? `https://creativecommons.org/licenses/${cc[1]!.toLowerCase()}/${cc[2]}/` : undefined;
}
