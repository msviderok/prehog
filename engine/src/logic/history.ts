export type History<T> = { readonly past: readonly T[]; readonly future: readonly T[] };
export const historyLimit = 100 as const;
export function emptyHistory<T>(): History<T> {
  return { past: [], future: [] };
}
export function record<T>(h: History<T>, before: T): History<T> {
  return { past: [...h.past, before].slice(-historyLimit), future: [] };
}
export function undo<T>({ past, future }: History<T>, current: T) {
  return past.length
    ? { value: past.at(-1)!, history: { past: past.slice(0, -1), future: [...future, current] } }
    : null;
}
export function redo<T>({ past, future }: History<T>, current: T) {
  return !future.length
    ? null
    : { value: future.at(-1)!, history: { past: [...past, current], future: future.slice(0, -1) } };
}
