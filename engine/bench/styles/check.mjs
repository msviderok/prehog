import { launch } from "../../../scripts/game.mjs";
import { editor } from "./browser.mjs";
import { assets } from "./assets.mjs";
import { PNG } from "pngjs";
import { writeFileSync } from "node:fs";
process.env.PROBE = "1";
const browser = await launch();
console.log(browser.version());
if (browser.version() !== "159.0.8154.113")
  throw Error("Reference Chrome version differs. Re-baseline before comparing.");
const kinds = ["css", "css", "tailwind", "stylex"];
const results = [];
try {
  for (const width of [480, 256])
    for (const playground of [false, true]) {
      const pages = await Promise.all(
        kinds.map((kind) => editor(browser, assets(kind), playground, width)),
      );
      const all = (fn) => Promise.all(pages.map(fn));
      async function snap(name) {
        const id = width + "-" + name;
        await all((page) =>
          page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise((r) => setTimeout(r, 500));
            await Promise.all(
              document
                .querySelector("main")
                .shadowRoot.getAnimations()
                .filter((a) => a.effect.getTiming().iterations !== Infinity)
                .map((a) => a.finished.catch(() => {})),
            );
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          }),
        );
        const images = await all((page) => page.screenshot({ caret: "hide" }));
        const pixels = images.map((buffer) => {
          const { data } = PNG.sync.read(buffer);
          return new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4);
        });
        const counts = pixels
          .slice(1)
          .map((data) => data.reduce((n, x, i) => n + Number(x !== pixels[0][i]), 0));
        console.log(id, ...counts);
        if (counts.some(Boolean)) process.exitCode = 1;
        results.push({ id, counts });
        for (const [i, img] of images.entries())
          writeFileSync(".scratch/" + id + "-" + i + ".png", img);
      }
      const click = (selector) => all((p) => p.locator(selector).first().click());
      const tab = async (name) => {
        await all((p) => p.getByRole("tab", { name, exact: true }).evaluate((el) => el.click()));
        await snap(name);
      };
      if (playground) {
        await snap("buttons");
        await all((p) => p.locator(".button").first().hover());
        await snap("hover");
        await all((p) => p.mouse.down());
        await snap("pressed");
        await all(async (p) => {
          await p.mouse.up();
          await p.mouse.move(0, 0);
          await p.keyboard.press("Tab");
        });
        await snap("focus");
        for (const name of ["Form", "Lists", "Text", "Sounds", "Popups"]) {
          await tab(name);
          if (name === "Form") {
            await all((p) => p.locator(".select").first().focus());
            await all((p) => p.keyboard.press("Enter"));
            await snap("select");
            await all((p) => p.keyboard.press("Escape"));
            await all((p) => p.locator("input[aria-label=Name]").first().focus());
            await snap("field-focus");
          }
          if (name === "Lists") {
            await all((p) => p.locator(".tree-row").nth(1).hover());
            await snap("row-hover");
            await all((p) => p.mouse.move(0, 0));
          }
        }
        await click('button:text-is("Dialog")');
        await snap("dialog");
        await click('button:text-is("Cancel")');
        await click('button:text-is("Context menu")');
        await snap("context");
        await all((p) => p.keyboard.press("Escape"));
        await click('button:text-is("Fly-out")');
        await snap("flyout");
      } else {
        await snap("board");
        await all((p) =>
          p.evaluate(() => {
            const readout = document.createElement("div");
            readout.slot = "readouts";
            readout.className = "tools tool-readouts";
            readout.innerHTML =
              '<dl class="tool-pairs"><dt>route</dt><dd>/main</dd><dt>player.x</dt><dd>45</dd></dl>';
            document.querySelector("main").append(readout);
          }),
        );
        await snap("readouts");
        await all((p) => p.locator("[slot=readouts]").evaluate((el) => el.remove()));
        for (const name of ["scene", "sound", "feel", "player"]) {
          const s = '[data-panel="' + name + '"]';
          if (await pages[0].locator(s).count()) {
            await click(s);
            await all((p) => p.mouse.move(0, 0));
            await snap(name);
            if (name === "scene") {
              await click(".section-title");
              await snap("world");
              await click(".section-title");
              await all((p) => p.locator(".scenery .tree-ind").last().click());
              await snap("expanded");
              await all((p) => p.locator(".scenery [data-row]").first().dblclick());
              await snap("object");
              for (const label of ["Look", "Collision"])
                if (await pages[0].getByRole("tab", { name: label, exact: true }).count())
                  await tab(label);
            }
            if (name === "sound") await tab("Mix");
            if (name === "feel") for (const label of ["Void", "Float", "Film"]) await tab(label);
            if (name === "player") for (const label of ["Outfit", "Fixes"]) await tab(label);
          }
        }
        await all((p) => p.keyboard.press("?"));
        await snap("shortcuts");
        await all((p) =>
          p.evaluate(() => {
            document.querySelector("main").shadowRoot.querySelector("dialog[open]").close();
            void window.inspector.ask({
              credit: { pack: "Box", creator: "Example", license: "CC0", attribution: "Example" },
              src:
                window.inspector.host?.images?.()[0]?.src ||
                'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
              evidence: ["test"],
              confirm: () => true,
            });
          }),
        );
        await snap("credit");
      }
      await all((p) => p.close());
    }
} finally {
  writeFileSync(".scratch/check.json", JSON.stringify({ kinds, results }, null, 2));
  await browser.close();
}
