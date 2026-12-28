import { writeFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const dep = createRequire("BENCH_DEPS/bench.js");
export async function port(kind = "KIND") {
  async function compile() {
    const file = import.meta.dirname + "/src/styles/classes.js";
    const input = readFileSync(file, "utf8");
    if (kind === "tailwind") {
      const original = readFileSync(import.meta.dirname + "/src/styles/editor.css", "utf8");
      const imports = original.match(/^@import .*;$/gm).join("\n");
      const compiler = await dep("tailwindcss").compile(
        "@tailwind utilities;\n" + original.replace(/^@import .*;$/gm, ""),
      );

      return {
        code: input,
        css: imports + "\n" + compiler.build(input.split('"').flatMap((s) => s.split(" "))),
      };
    }
    const plugin = dep("@stylexjs/babel-plugin");
    const { code, metadata } = createRequire(import.meta.url)("@babel/core").transformSync(input, {
      filename: file,
      babelrc: false,
      configFile: false,
      plugins: [[plugin, { runtimeInjection: false, dev: false }]],
    });
    return {
      code: code.replace(/import .*@stylexjs\/stylex.*;/, ""),
      css: metadata.stylex.map(([, rule]) => rule.ltr).join("\n"),
    };
  }
  const { css, code } = await compile();
  const path = import.meta.dirname + "/src/styles/";
  const sheet =
    kind === "tailwind"
      ? css
      : readFileSync(path + "editor.css", "utf8").replace(
          /(?<=@import ".\/tokens.css";)/,
          () => "\n" + css + "\n",
        );
  writeFileSync(path + "compiled.css", sheet);
  return {
    name: "editor-styles",
    enforce: "pre",
    transform(input, id) {
      if (id.endsWith("/styles/classes.js")) return code;
    },
  };
}
