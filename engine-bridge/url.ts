// The game owns navigation. Toggle only the editor query flag.
export function gameURL(href: string) {
  const url = new URL(href);
  url.searchParams.delete("engine");
  return url;
}

export function editorURL(href: string, playground = false) {
  const url = gameURL(href);
  url.search += (url.search ? "&" : "?") + (playground ? "engine=components" : "engine");
  return url;
}
