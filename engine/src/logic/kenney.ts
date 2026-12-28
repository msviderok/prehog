export const KENNEY_AUDIO_URL = "https://kenney.nl/assets/category:Audio";
export const KENNEY_LICENSE = "CC0 1.0";

export type KenneyPack = {
  id: string;
  title: string;
  url: string;
  cover?: string;
  description?: string;
  license: typeof KENNEY_LICENSE;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NON_PACK_SLUGS = new Set(["random"]);

export function validKenneySlug(slug: string): boolean {
  return SLUG_RE.test(slug) && !NON_PACK_SLUGS.has(slug);
}

export function kenneySlugFromUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" || parsed.hostname !== "kenney.nl") return null;
    const match = /^\/assets\/([^/?#]+)\/?$/.exec(parsed.pathname);
    if (!match) return null;
    const slug = match[1]!;
    return validKenneySlug(slug) ? slug : null;
  } catch {
    return null;
  }
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function safeKenneyHttps(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new URL(decodeHtmlEntities(raw).trim(), "https://kenney.nl");
    return parsed.protocol === "https:" && parsed.hostname === "kenney.nl"
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

/** Parse asset cards from `https://kenney.nl/assets/category:Audio`. */
export function parseKenneyAudioListing(html: string): KenneyPack[] {
  const seen = new Set<string>();
  const packs: KenneyPack[] = [];
  const cardRe = /<div\s+class=['"]asset['"][^>]*>([\s\S]*?)<\/h2>/gi;
  let match: RegExpExecArray | null;
  while ((match = cardRe.exec(html)) !== null) {
    const block = match[1]!;
    const linkMatch = /<a[^>]+href=['"]([^'"]+)['"]/i.exec(block);
    const url = safeKenneyHttps(linkMatch?.[1]);
    if (!url) continue;
    const slug = kenneySlugFromUrl(url);
    if (!slug || seen.has(slug)) continue;
    const titleMatch = /<h2[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i.exec(block);
    const title = decodeHtmlEntities(titleMatch?.[1] ?? slug)
      .replace(/<[^>]+>/g, "")
      .trim();
    if (!title) continue;
    const imgMatch = /<img[^>]+src=['"]([^'"]+)['"]/i.exec(block);
    const cover = safeKenneyHttps(imgMatch?.[1]);
    seen.add(slug);
    packs.push({
      id: slug,
      title,
      url: `https://kenney.nl/assets/${slug}`,
      ...(cover ? { cover } : {}),
      description: "CC0 1.0 audio pack by Kenney",
      license: KENNEY_LICENSE,
    });
  }
  return packs.sort((a, b) => a.title.localeCompare(b.title));
}

/** Extract the hex download ID from a Kenney asset page HTML. */
export function parseKenneyDownloadId(html: string): string | null {
  const match = /data-download-id=['"]([0-9a-f]{8,256})['"]/i.exec(html);
  return match ? match[1]! : null;
}

/** Extract the page title (`<h1>`) from a Kenney asset page HTML. */
export function parseKenneyPackTitle(html: string, fallback: string): string {
  const match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (!match) return fallback;
  const text = decodeHtmlEntities(match[1]!)
    .replace(/<[^>]+>/g, "")
    .trim();
  return text || fallback;
}
