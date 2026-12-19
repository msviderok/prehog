const unknownTerms = /^(?:unknown|unconfirmed|uncertain|pending|tbd|n\/?a|none|\?+)(?:\b|$)/i;
const restrictive =
  /\b(?:all rights reserved|no derivatives|non[- ]commercial|cc[ -]by[ -](?:nc|nd)\b)/i;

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

export const maxUploadBytes = 3 * 1024 * 1024;
