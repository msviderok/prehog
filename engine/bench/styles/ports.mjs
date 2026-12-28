import {
  cpSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  symlinkSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { resolve, relative, dirname } from "node:path";
import parse from "postcss-selector-parser";
import postcss from "postcss";
const source = resolve(import.meta.dirname, "../..");
const read = (file) => readFileSync(file, "utf8");
const utilities = {
  "display:flex": "flex",
  "display:inline-flex": "inline-flex",
  "display:block": "block",
  "display:grid": "grid",
  "display:none": "hidden",
  "flex-direction:column": "flex-col",
  "flex:none": "flex-none",
  "align-items:center": "items-center",
  "justify-content:center": "justify-center",
  "justify-content:space-between": "justify-between",
  "box-sizing:border-box": "box-border",
  "position:relative": "relative",
  "position:absolute": "absolute",
  "pointer-events:none": "pointer-events-none",
  "pointer-events:auto": "pointer-events-auto",
  "white-space:nowrap": "whitespace-nowrap",
  "cursor:pointer": "cursor-pointer",
  "width:100%": "w-full",
  "height:100%": "h-full",
  "overflow:hidden": "overflow-hidden",
  "overflow:auto": "overflow-auto",
  "text-overflow:ellipsis": "text-ellipsis",
};
function utility({ prop, value }) {
  return (
    utilities[prop + ":" + value] ??
    "[" + prop + ":" + value.replaceAll('"', "'").replaceAll("_", "\\_").replace(/\s+/g, "_") + "]"
  );
}
function properties(prop, value) {
  const key = prop.startsWith("--") ? prop : prop.replace(/-([a-z])/g, (_, s) => s.toUpperCase());
  if (key === "animation") {
    if (value === "none")
      return {
        animationName: "none",
        animationDuration: "0s",
        animationTimingFunction: "ease",
        animationFillMode: "none",
      };
    if (value === "row-fill linear forwards")
      return {
        animationName: "row-fill",
        animationTimingFunction: "linear",
        animationFillMode: "forwards",
      };
    const [animationName, animationDuration, animationTimingFunction] = value.split(" ");
    return { animationName, animationDuration, animationTimingFunction };
  }
  if (key === "background")
    return { backgroundColor: value === "none" ? "transparent" : value, backgroundImage: "none" };
  if (/^border(Left|Right|Top|Bottom|Block|Inline)?$/.test(key)) {
    const [, width, style, color] = value.match(/^(\S+) (solid|dashed) (.+)$/) ?? [];
    if (!width && value !== "0") throw Error(value);
    return {
      [key + "Width"]: width ?? "0",
      [key + "Style"]: style ?? "none",
      [key + "Color"]: color ?? "currentColor",
    };
  }
  return { [key]: value.replace(/\s+/g, " ") };
}
export function prepare(kind, base) {
  if (!["css", "tailwind", "stylex"].includes(kind)) throw Error("Unknown variant");
  const root = resolve(base, kind),
    styles = resolve(root, "src/styles");
  mkdirSync(root, { recursive: true });
  for (const name of [
    "src",
    "build.mjs",
    "package.json",
    "DESIGN.md",
    "tsconfig.json",
    "index.html",
    "library-tiles.ts",
    "design-rules.mjs",
    "verify-design-system.mjs",
  ])
    cpSync(resolve(source, name), resolve(root, name), { recursive: true });
  for (const [from, to] of [
    [resolve(source, "../tsconfig.json"), resolve(base, "tsconfig.json")],
    [source + "/node_modules", root + "/node_modules"],
    [resolve(source, "../engine-bridge"), resolve(base, "engine-bridge")],
    [resolve(source, "../node_modules"), resolve(base, "node_modules")],
  ]) {
    if (!existsSync(to)) symlinkSync(from, to, "dir");
  }
  if (kind === "css") return root;
  const tw = kind === "tailwind",
    rules = {},
    names = {},
    fallback = [];
  const css = postcss.parse(
    read(styles + "/editor.css").replace('@import "./ui.css";', read(styles + "/ui.css")),
  );
  const add = (name, value) => (names[name] ??= []).push(value);
  css.walkRules((rule) => {
    const decls = rule.nodes.filter((n) => n.type === "decl");
    const simple = rule.selectors.every((s) => /^\.[\w-]+$/.test(s));
    if (tw) {
      if (rule.parent.name === "keyframes") {
        fallback.push({
          selector: rule.parent.params + " " + rule.selector,
          reason: "Tailwind disallows @apply in keyframes",
        });
        return;
      }
      const props = decls.map((d) => d.prop);
      if (
        simple &&
        rule.parent === css &&
        !props.some((p) => props.some((other) => other.startsWith(p + "-")))
      ) {
        for (const selector of rule.selectors) add(selector.slice(1), decls.map(utility).join(" "));
        rule.remove();
      } else {
        // Preserve declaration order for interacting shorthands.
        for (const decl of decls)
          decl.replaceWith(postcss.atRule({ name: "apply", params: utility(decl) }));
      }
      return;
    }
    const targets = parse()
      .astSync(rule.selector)
      .nodes.map((sel) => {
        const subject = sel.nodes.slice(
          sel.nodes.findLastIndex((n) => n.type === "combinator") + 1,
        );
        const cls = subject.find((n) => n.type === "class");
        if (!cls) return null;
        const pseudo = subject.find(
          (n) => n.type === "pseudo" && /^::|^:(before|after)$/.test(n.value),
        );
        const end = pseudo?.toString() ?? "";
        pseudo?.remove();
        if (subject.length === (pseudo ? 2 : 1)) cls.replaceWith(parse.universal({ value: "*" }));
        else cls.remove();
        const context = sel.toString().trim();
        return {
          name: cls.value,
          condition: (context === "*" ? "" : ":is(" + context + ")") + end,
        };
      });
    if (targets.some((t) => !t)) {
      fallback.push({
        selector: rule.selector,
        reason:
          rule.parent.name === "keyframes"
            ? "Named keyframe step"
            : "Subject lacks a direct class hook or needs zero specificity",
      });
      return;
    }
    for (const { name, condition } of targets) {
      const key = name + "_" + Object.keys(rules).length;
      const values = {};
      for (const decl of decls) Object.assign(values, properties(decl.prop, decl.value));
      for (const prop in values) {
        let value = values[prop];
        if (condition) value = { default: null, [condition]: value };
        for (let parent = rule.parent; parent !== css; parent = parent.parent)
          value = { default: null, ["@" + parent.name + " " + parent.params]: value };
        values[prop] = value;
      }
      rules[key] = values;
      add(name, key);
    }
    rule.remove();
  });
  const data = tw
    ? Object.entries(names).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v.join(" ")))
    : Object.entries(names).map(
        ([k, v]) =>
          JSON.stringify(k) +
          ": [" +
          v.map((key) => "sx.attrs(styles." + key.replaceAll("-", "_") + ").class").join(", ") +
          '].join(" ")',
      );
  const definitions = tw
    ? ""
    : "import * as sx from '@stylexjs/stylex'\nconst styles=sx.create(" +
      JSON.stringify(
        Object.fromEntries(Object.entries(rules).map(([k, v]) => [k.replaceAll("-", "_"), v])),
        null,
        2,
      ) +
      ")\n";
  writeFileSync(styles + "/classes.d.ts", "export function benchClasses(names:string):string\n");
  writeFileSync(
    styles + "/classes.js",
    definitions +
      "const classes = {\n" +
      data.join(",\n") +
      '\n}\nexport function benchClasses(names){return names.split(" ").map(name=>classes[name]?name+" "+classes[name]:name).join(" ")}\n',
  );
  writeFileSync(styles + "/editor.css", css.toString());
  writeFileSync(root + "/fallbacks.json", JSON.stringify(fallback, null, 2));
  for (const file of readdirSync(root + "/src", { recursive: true }).filter((f) =>
    f.endsWith(".tsx"),
  )) {
    const path = root + "/src/" + file;
    const orig = read(path);
    const code = orig
      .replace("editor.css?inline", "compiled.css?inline")
      .replace(
        'class={bare() ? "bare " + props.class : "button"}',
        'class={bare() ? "bare " + props.class : benchClasses("button")}',
      )
      .replace(/\bclass="([^"]+)"/g, 'class={benchClasses("$1")}')
      .replace(/\bclass=\{(?!benchClasses|bare)([^\n]+?)\}(?= |$)/gm, "class={benchClasses($1)}")
      .replace(/\.className = "(ed|layer)";/g, '.className = benchClasses("$1");');
    if (code !== orig)
      writeFileSync(
        path,
        'import {benchClasses} from "./' +
          relative(dirname(path), styles) +
          '/classes.js";\n' +
          code,
      );
  }
  const plugin = read(import.meta.dirname + "/plugin.mjs").replaceAll("KIND", kind);
  writeFileSync(
    root + "/build.mjs",
    read(source + "/build.mjs")
      .replace("if (import.meta.main) await bundle();", "")
      .replace("plugins: [solid()]", "plugins: [await port(), solid()]") +
      "\n" +
      plugin.replaceAll("BENCH_DEPS", import.meta.dirname + "/node_modules") +
      "\nif (import.meta.main) await bundle();\n",
  );
  return root;
}
