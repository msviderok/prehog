/** Scores what an agent built. See README.md.
 *    node engine/bench/score.mjs <task> <base commit> <checkout> [<checkout>…]  */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** How often each component stands in a source. */
export function components(source) {
  const counts = {};
  for (const [, name] of source.matchAll(/<([A-Z]\w*)\b/g)) counts[name] = (counts[name] ?? 0) + 1;
  return counts;
}
/** What there is more of afterwards. */
export function added(before, after) {
  return Object.fromEntries(
    Object.entries(after)
      .map(([name, count]) => [name, count - (before[name] ?? 0)])
      .filter(([, count]) => count > 0),
  );
}
/** 1 when two results use the same components equally often, 0 when they share none. */
export function agreement(a, b) {
  let same = 0;
  let all = 0;
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    same += Math.min(a[name] ?? 0, b[name] ?? 0);
    all += Math.max(a[name] ?? 0, b[name] ?? 0);
  }
  return all ? same / all : 1;
}
const count = (source, text) => source.split(text).length - 1;
/** What a task asks for and the result does not have. A `|` stands between things that are equally right. */
export function missing(task, before, after) {
  const more = added(components(before), components(after));
  return [
    ...task.uses.filter((any) => !any.some((name) => more[name])).map((any) => any.join("|")),
    ...(task.props ?? []).filter(
      (any) => !any.split("|").some((text) => count(after, text) > count(before, text)),
    ),
  ];
}
/** Files a feature must not touch: the system itself, and what checks it. */
export const forbidden = (file) =>
  /^engine\/(?:src\/components\/(?:ui\/|Components\.tsx)|src\/styles\/|design-rules|verify-design|DESIGN\.md)/.test(
    file,
  );

function score(task, base, root, ui) {
  const git = (...args) => {
    const run = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1e8 });
    if (run.status !== 0) throw new Error(run.stderr);
    return run.stdout.split("\0").filter(Boolean);
  };
  const files = [
    ...git("diff", "--name-only", "--no-renames", "-z", base),
    ...git("ls-files", "--others", "--exclude-standard", "-z"),
  ];
  const screens = files.filter((file) => /^engine\/src\/.*\.tsx$/.test(file) && !forbidden(file));
  const old = (file) => {
    const run = spawnSync("git", ["show", `${base}:${file}`], { cwd: root, encoding: "utf8" });
    return run.status === 0 ? run.stdout : "";
  };
  const now = (file) =>
    existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : "";
  const before = screens.map(old).join("\n");
  const after = screens.map(now).join("\n");
  const passes = (script) =>
    spawnSync("pnpm", ["--dir", "engine", "run", script], { cwd: root }).status === 0;
  const all = added(components(before), components(after));
  const result = {
    checkout: root,
    types: passes("check"),
    rules: passes("verify:ds"),
    missing: missing(task, before, after),
    touched: files.filter(forbidden),
    used: Object.fromEntries(Object.entries(all).filter(([name]) => ui.has(name))),
  };
  return {
    pass: result.types && result.rules && !result.missing.length && !result.touched.length,
    ...result,
  };
}

if (import.meta.main) {
  const [id, base, ...roots] = process.argv.slice(2);
  const tasks = JSON.parse(readFileSync(join(import.meta.dirname, "tasks.json"), "utf8"));
  const task = tasks.find((one) => one.id === id);
  if (!task || !base || !roots.length)
    throw new Error("Usage: score.mjs <task> <base commit> <checkout>…");
  const page = readFileSync(join(import.meta.dirname, "../src/components/Components.tsx"), "utf8");
  const ui = new Set(Object.keys(components(page)));
  const results = roots.map((root) => score(task, base, root, ui));
  const pairs = results.flatMap((a, i) =>
    results.slice(i + 1).map((b) => agreement(a.used, b.used)),
  );
  const mean = pairs.length ? pairs.reduce((sum, n) => sum + n, 0) / pairs.length : null;
  console.log(
    JSON.stringify({ task: id, agreement: mean && Number(mean.toFixed(2)), results }, null, 2),
  );
}
