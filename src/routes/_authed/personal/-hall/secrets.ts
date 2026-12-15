const KONAMI = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
];
const STORAGE_KEY = "personal-secrets";
export function loadSecrets() {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as string[]);
  } catch {
    return new Set<string>();
  }
}
export function saveSecrets(secrets: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...secrets]));
  } catch {
    /* Storage may be disabled. */
  }
}
export function pushKonami(buf: string[], key: string) {
  const next = [...buf, key.toLowerCase()].slice(-10);
  return { buf: next, hit: next.join() === KONAMI.join() };
}
