export const GOOD_GAME_SOUNDS_CATALOG_URL = "https://goodgamesounds.com/catalog.json";

export type GoodGameSound = {
  id: string;
  title: string;
  family: string;
  category: string;
  kind?: string;
  tags: string[];
  creator?: string;
  sourceUrl?: string;
  license?: string;
  url: string;
  duration: number;
  bytes?: number;
  searchText: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  movement: "Movement",
  "world-props": "World & Props",
  "impacts-combat": "Impacts & Combat",
  "ambience-weather": "Ambience & Weather",
  "ui-feedback": "UI & Feedback",
  other: "Other",
};

const CATEGORY_ORDER = [
  "movement",
  "impacts-combat",
  "world-props",
  "ambience-weather",
  "ui-feedback",
  "other",
];

export function formatGoodGameCategory(category: string): string {
  const mapped = CATEGORY_LABELS[category];
  if (mapped) return mapped;
  return category
    .split("-")
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join(" ");
}

export function compareGoodGameCategories(a: string, b: string): number {
  const ia = CATEGORY_ORDER.indexOf(a);
  const ib = CATEGORY_ORDER.indexOf(b);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
}

function resolveHttpsUrl(base: URL, raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  try {
    const resolved = new URL(raw, base);
    return resolved.protocol === "https:" ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

export function parseGoodGameSounds(
  raw: unknown,
  catalogUrl = GOOD_GAME_SOUNDS_CATALOG_URL,
): GoodGameSound[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const doc = raw as Record<string, unknown>;
  if (!Array.isArray(doc.sounds)) return [];
  const basePath = typeof doc.base === "string" && doc.base.trim() ? doc.base : "./";
  let baseUrl: URL;
  try {
    baseUrl = new URL(basePath, catalogUrl);
  } catch {
    return [];
  }
  const list: GoodGameSound[] = [];
  for (const item of doc.sounds) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const s = item as Record<string, unknown>;
    if (typeof s.id !== "string" || !s.id.trim()) continue;
    if (typeof s.title !== "string" || !s.title.trim()) continue;
    const url = resolveHttpsUrl(baseUrl, s.wav);
    if (!url) continue;
    const family = typeof s.family === "string" && s.family.trim() ? s.family.trim() : "General";
    const category =
      typeof s.category === "string" && s.category.trim() ? s.category.trim() : "other";
    const kind = typeof s.kind === "string" && s.kind.trim() ? s.kind.trim() : undefined;
    const creator =
      typeof s.creator === "string" && s.creator.trim() ? s.creator.trim() : undefined;
    const tags = Array.isArray(s.tags)
      ? s.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
      : [];
    const sourceUrl = resolveHttpsUrl(baseUrl, s.source_url);
    const rights =
      s.rights && typeof s.rights === "object" ? (s.rights as Record<string, unknown>) : undefined;
    const license =
      rights && typeof rights.spdx === "string" && rights.spdx.trim()
        ? rights.spdx.trim()
        : undefined;
    const seconds = Number(s.seconds);
    const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
    const rawBytes = Number(s.bytes);
    const bytes = Number.isFinite(rawBytes) && rawBytes > 0 ? rawBytes : undefined;
    const searchText = [
      s.title,
      family,
      formatGoodGameCategory(category),
      category,
      kind ?? "",
      creator ?? "",
      tags.join(" "),
    ]
      .join(" ")
      .toLowerCase();
    list.push({
      id: s.id.trim(),
      title: s.title.trim(),
      family,
      category,
      kind,
      tags,
      creator,
      sourceUrl,
      license,
      url,
      duration,
      bytes,
      searchText,
    });
  }
  return list;
}

let cachedCatalog: Promise<GoodGameSound[]> | null = null;

export function fetchGoodGameSounds(signal?: AbortSignal): Promise<GoodGameSound[]> {
  if (!cachedCatalog) {
    cachedCatalog = fetch(GOOD_GAME_SOUNDS_CATALOG_URL)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load Good Game Sounds catalog.");
        return parseGoodGameSounds(await response.json());
      })
      .catch((err) => {
        cachedCatalog = null;
        throw err;
      });
  }
  if (!signal) return cachedCatalog;
  if (signal.aborted)
    return Promise.reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
  return new Promise<GoodGameSound[]>((resolve, reject) => {
    const onAbort = () => reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    cachedCatalog!.then(
      (data) => {
        signal.removeEventListener("abort", onAbort);
        resolve(data);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}
