import { sharedPrefix } from "./shared-prefix.ts";

export type TreeNode<T = undefined> = {
  value: string;
  label: string;
  /** The label without what all files next to it start with. */
  short?: string;
  data?: T;
  children?: TreeNode<T>[];
  disabled?: boolean;
};

/** The files of a pack in their folders: folders first, both by name. */
export function packTree<T, F extends { file: string }>(
  pack: string,
  files: readonly F[],
  leaf: (file: F, name: string) => T,
  folder: T,
  prefix = "itch",
): TreeNode<T>[] {
  type Bucket = { folders: Map<string, Bucket>; files: TreeNode<T>[] };
  const root: Bucket = { folders: new Map(), files: [] };
  for (const file of files) {
    const parts = file.file.split("/").filter(Boolean);
    const name = parts.pop();
    if (!name) continue;
    let bucket = root;
    for (const part of parts) {
      let next = bucket.folders.get(part);
      if (!next) bucket.folders.set(part, (next = { folders: new Map(), files: [] }));
      bucket = next;
    }
    bucket.files.push({
      value: `${prefix}/${pack}/${file.file}`,
      label: name,
      data: leaf(file, name),
    });
  }
  function nodes(path: string, bucket: Bucket): TreeNode<T>[] {
    const folders = [...bucket.folders]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, child]) => ({
        value: `${path}/${name}`,
        label: name,
        data: folder,
        children: nodes(`${path}/${name}`, child),
      }));
    const list = [...bucket.files].sort((a, b) => a.label.localeCompare(b.label));
    const cut = sharedPrefix(list.map(({ label }) => label));
    if (cut) for (const file of list) file.short = file.label.slice(cut);
    return [...folders, ...list];
  }
  return nodes(`${prefix}/${pack}`, root);
}

/** What a row stands for: a whole pack, or a folder or file in it. */
export function inPack(value: string) {
  const match = /^itch[:/](\d+-\d+)(?:\/(.+))?$/.exec(value);
  return match ? { pack: match[1]!, path: match[2] ?? "" } : null;
}

/** What a Kenney row stands for: a whole pack, or a folder or file in it. */
export function inKenneyPack(value: string) {
  const match = /^kenney[:/]([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(.+))?$/.exec(value);
  return match ? { pack: match[1]!, path: match[2] ?? "" } : null;
}

export function filterTree<T>(
  nodes: readonly TreeNode<T>[],
  query: string,
  text: (node: TreeNode<T>) => string,
): TreeNode<T>[] {
  if (!query) return [...nodes];
  return nodes.flatMap((node) => {
    if (text(node).toLowerCase().includes(query)) return [node];
    const children = node.children && filterTree(node.children, query, text);
    return children?.length ? [{ ...node, children }] : [];
  });
}

const same = (a: unknown, b: unknown) => {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) =>
      Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  );
};
/** Hands out the node of the last time if nothing in it changed, so its row stays as it is. */
export function createKeeper<T>() {
  let before = new Map<string, TreeNode<T>>();
  return (nodes: readonly TreeNode<T>[]) => {
    const now = new Map<string, TreeNode<T>>();
    const keep = (node: TreeNode<T>): TreeNode<T> => {
      const old = before.get(node.value);
      const children = node.children?.map(keep);
      const kept =
        old &&
        old.label === node.label &&
        old.short === node.short &&
        old.disabled === node.disabled &&
        same(old.data, node.data) &&
        same(old.children, children)
          ? old
          : { ...node, children };
      now.set(node.value, kept);
      return kept;
    };
    const result = nodes.map(keep);
    before = now;
    return result;
  };
}
