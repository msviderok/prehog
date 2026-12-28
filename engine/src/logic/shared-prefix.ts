/** Names shorter than this fit in the list as they are. */
const roomy = 28;

/** How much of the start of these names is the same and says nothing. What is left always has a word in it. */
export function sharedPrefix(names: readonly string[]): number {
  if (names.length < 2 || names.every((name) => name.length <= roomy)) return 0;
  const [first, ...rest] = names as [string, ...string[]];
  let same = first.length;
  for (const name of rest) {
    let i = 0;
    while (i < same && name[i] === first[i]) i++;
    same = i;
  }
  const says = (name: string, from: number) =>
    /\p{L}{2}/u.test(name.slice(from).replace(/\.[^.]*$/, ""));
  for (let cut = same; cut > 0; cut--)
    if (/[\s_-]/.test(first[cut - 1]!) && names.every((name) => says(name, cut))) return cut;
  return 0;
}
