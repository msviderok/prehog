/** The rules of `DESIGN.md` that a machine can check. Each takes sources and answers what is wrong with them. */

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (text) => text.replace(/[^\n]/g, " "));
const lineOf = (source, index) => source.slice(0, index).split("\n").length;
function matches(file, source, pattern, message) {
  return [...source.matchAll(pattern)].map(
    (match) => `${file}:${lineOf(source, match.index)} ${message(match)}`,
  );
}

const instead = {
  button: "Button, Action or Toggle",
  select: "Select",
  input: "TextField, SearchField, NumberField, Adjustment or Check",
  textarea: "a new primitive in components/ui",
  dialog: "Dialog",
  label: "FormRow or Check",
  kbd: "Kbd",
  hr: "Divider",
  a: "TextLink",
  h1: "Dialog, Section or GroupHead",
  h2: "Dialog, Section or GroupHead",
  h3: "Dialog, Section or GroupHead",
  h4: "Dialog, Section or GroupHead",
};
/** A file outside `components/ui`: it puts primitives together and has none of its own. */
export function featureRules(file, source) {
  return [
    ...matches(
      file,
      source,
      new RegExp(`<(${Object.keys(instead).join("|")})(?=[\\s>])`, "g"),
      ([, tag]) => `<${tag}> is not allowed here, use ${instead[tag]}`,
    ),
    ...matches(file, source, /@ui-sdk\/\w+/g, ([name]) => `${name} belongs into components/ui`),
    ...matches(
      file,
      source,
      /\bdata-(variant|size)=/g,
      ([, name]) => `data-${name} is set by the component, use the prop "${name}"`,
    ),
  ];
}

const colours =
  /:[^;{}]*?(?<![-\w])(orange|dodgerblue|red|green|blue|yellow|black|gr[ae]y|teal|purple|pink)(?![-\w])/g;
/** Any stylesheet but `theme.css`. Only `tokens.css` may name a colour. */
export function styleRules(file, css) {
  const source = strip(css);
  const sizes = [...source.matchAll(/(?<![-\w])(font-size|gap|row-gap|column-gap):\s*([^;}]+)/g)]
    .filter(([, , value]) =>
      value
        .trim()
        .split(/\s+/)
        .some((part) => !/^(?:0|1px|inherit|var\(--e-[\w-]+\))$/.test(part)),
    )
    .map(
      (match) =>
        `${file}:${lineOf(source, match.index)} ${match[1]}: ${match[2].trim()} is not a token, use var(--e-…)`,
    );
  return [
    ...sizes,
    ...matches(
      file,
      source,
      /border-(?:top|bottom|start|end)-(?:left|right|start|end)-radius:/g,
      () => "use border-radius: var(--radius) or var(--round)",
    ),
    ...(file.endsWith("tokens.css")
      ? []
      : matches(file, source, colours, ([, name]) => `${name} is not a token`)),
  ];
}

const layout = ["secin", "pair", "nums", "acts", "line", "rscroll", "list"];
/** In `editor.css`: a layout class that looks different in one place, and a part of a component found by an attribute. */
export function layoutRules(file, css) {
  const source = strip(css);
  return [...source.matchAll(/([^{};]+)\{/g)].flatMap((match) => {
    const line = lineOf(source, match.index + match[1].search(/\S/));
    return match[1].split(/,(?![^(]*\))/).flatMap((one) => {
      const selector = one.trim().replace(/\s+/g, " ");
      if (!selector || selector.startsWith("@")) return [];
      const parts = selector.replace(/\([^)]*\)/g, "").split(/\s*[ >+~]\s*/);
      const last = parts.at(-1);
      if (parts.length > 1 && /^\[/.test(last))
        return [`${file}:${line} ${selector} reaches into a component, use one of its props`];
      const name = layout.find((name) => new RegExp(`\\.${name}(?![\\w-])`).test(last));
      return name && parts.length > 1
        ? [`${file}:${line} ${selector} changes the layout class "${name}" in one place`]
        : [];
    });
  });
}

/** The same selector twice in one stylesheet: the second one changes the first from far away. */
export function repeatedSelectors(file, css) {
  const seen = new Map();
  const found = [];
  let depth = 0;
  let start = 0;
  const source = strip(css);
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === ";" && depth === 0) start = i + 1;
    if (char === "{") {
      if (depth++ === 0) {
        const selector = source.slice(start, i).trim().replace(/\s+/g, " ");
        if (!selector.startsWith("@")) {
          const line = lineOf(source, start + source.slice(start, i).search(/\S/));
          if (seen.has(selector))
            found.push(`${file}:${line} ${selector} is already at line ${seen.get(selector)}`);
          else seen.set(selector, line);
        }
      }
    }
    if (char === "}" && --depth === 0) start = i + 1;
  }
  return found;
}

/** Classes that are written but have no style, and styles for classes nobody writes. */
export function classRules(styles, scripts) {
  const defined = new Map();
  for (const [file, css] of styles) {
    const source = strip(css);
    for (const match of source.matchAll(/\.([a-z][\w-]*)/gi))
      if (!defined.has(match[1])) defined.set(match[1], `${file}:${lineOf(source, match.index)}`);
  }
  const found = [];
  const code = [...scripts].map(([, source]) => source).join("\n");
  for (const [file, source] of scripts)
    for (const match of source.matchAll(/(?<![-\w])class="([^"]*)"/g))
      for (const name of match[1].split(/\s+/).filter(Boolean))
        if (!defined.has(name))
          found.push(`${file}:${lineOf(source, match.index)} class "${name}" has no style`);
  for (const [name, place] of defined)
    if (!new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(code))
      found.push(`${place} .${name} is not used`);
  return found;
}

/** Components of `components/ui` that `/?engine=components` does not show. */
export function missingFromCatalogue(primitives, catalogue, except = []) {
  const names = [...primitives].flatMap(([, source]) =>
    [...source.matchAll(/^export function ([A-Z]\w*)/gm)].map((match) => match[1]),
  );
  return names
    .filter((name) => !except.includes(name) && !new RegExp(`<${name}\\b`).test(catalogue))
    .map((name) => `components/Components.tsx does not show <${name}>`);
}

/** What a selector sets at the top level of a stylesheet. */
export function declarations(css, selector) {
  const result = {};
  const top = strip(css).replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  for (const [, head, body] of top.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (
      !head
        .split(",")
        .some((one) => one.trim().replace(/\s+/g, " ").replaceAll("'", '"') === selector)
    )
      continue;
    for (const line of body.split(";")) {
      const at = line.indexOf(":");
      if (at > 0)
        result[line.slice(0, at).trim()] = line
          .slice(at + 1)
          .trim()
          .replace(/\s+/g, " ")
          .replaceAll("'", '"');
    }
  }
  return result;
}
/** The game's copy of a control against the engine's. */
export function parity(engine, game, pairs) {
  return pairs.flatMap(([ours, theirs, properties]) => {
    const a = declarations(engine, ours);
    const b = declarations(game, theirs);
    return properties
      .filter((name) => a[name] !== b[name] || a[name] === undefined)
      .map((name) => `${theirs} { ${name}: ${b[name]} } should be ${a[name]}, as in ${ours}`);
  });
}
