import { launch } from "../../../scripts/game.mjs";
import { editor } from "./browser.mjs";
import { assets } from "./assets.mjs";
import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
const b = await launch();
const results = {};
try {
  for (const kind of ["css", "tailwind", "stylex"]) {
    const out = (results[kind] = {});
    const p = await editor(b, assets(kind), true, 480);
    for (const motion of ["no-preference", "reduce"]) {
      await p.emulateMedia({ reducedMotion: motion });
      const node = p.locator(".button[data-variant=primary]").first();
      const capture = async (label) => {
        out[motion + " " + label] = await node.evaluate(async (el) => {
          const read = () => {
            const s = getComputedStyle(el);
            return [
              s.transitionDuration,
              s.transitionTimingFunction,
              s.transform,
              s.backgroundColor,
              s.color,
            ];
          };
          const before = read();
          const animations = el
            .getAnimations()
            .map((a) => [
              a.transitionProperty,
              a.effect.getTiming().duration,
              a.effect.getTiming().easing,
              a.effect.getKeyframes().map((f) => [f.offset, f.easing, f[a.transitionProperty]]),
            ]);
          await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})));
          return { transition: before.slice(0, 2), animations, end: read().slice(2) };
        });
      };
      await capture("start");
      await node.hover();
      await capture("hover");
      await p.mouse.down();
      await capture("press");
      await p.mouse.up();
      await p.mouse.move(0, 0);
      await p.waitForTimeout(200);
      await node.focus();
      await p.keyboard.press("Space");
      await capture("keyboard");
      await p.getByRole("tab", { name: "Form" }).click();
      await p.locator(".select").first().focus();
      await p.keyboard.press("Enter");
      await p.waitForTimeout(200);
      out[motion + " select"] = await p
        .locator(".menu")
        .first()
        .evaluate((el) => {
          const s = getComputedStyle(el);
          return [
            s.animationName,
            s.animationDuration,
            s.animationTimingFunction,
            s.display,
            el.hidden,
          ];
        });
      await p.keyboard.press("Escape");
      await p.getByRole("tab", { name: "Buttons" }).click();
    }
    await p.close();
  }
  for (const kind of ["tailwind", "stylex"])
    console.log(
      kind,
      Object.keys(results.css).filter((k) => !isDeepStrictEqual(results.css[k], results[kind][k])),
    );
} finally {
  writeFileSync(".scratch/motion.json", JSON.stringify(results, null, 2));
  await b.close();
}
