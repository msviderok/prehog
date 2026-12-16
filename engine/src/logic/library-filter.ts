import type { Asset } from "../library-data";
export type Show = "all" | "favorites" | "recent";
export type LibraryQuery = {
  readonly text: string;
  readonly show: Show;
  readonly pack: string | "all";
};
export const recentLimit = 24 as const;
export function filterAssets(
  assets: readonly Asset[],
  q: LibraryQuery,
  favorites: readonly string[],
  recent: readonly string[],
) {
  const order = q.show === "favorites" ? favorites : recent;
  const found = assets.filter(
    (a) =>
      (q.pack === "all" || a.pack?.id === q.pack) &&
      [a.label, a.pack?.title].some((s) => s?.toLowerCase().includes(q.text.trim().toLowerCase())),
  );
  if (q.show === "all") return found;
  const byName = new Map(found.map((a) => [a.name, a]));
  return order.flatMap((n) => byName.get(n) ?? []);
}
export function pushRecent(list: readonly string[], name: string) {
  return [name, ...list.filter((n) => n !== name)].slice(0, recentLimit);
}
export function toggleFavorite(list: readonly string[], name: string) {
  return list.includes(name) ? list.filter((n) => n !== name) : [...list, name];
}
export function matchPacks<P extends { title: string; creator?: string | null }>(
  packs: readonly P[],
  text: string,
) {
  const words = text.trim().toLowerCase().split(/\s+/);
  return text.trim()
    ? packs.filter((p) =>
        words.every((w) => (p.title + " " + (p.creator ?? "")).toLowerCase().includes(w)),
      )
    : [];
}
