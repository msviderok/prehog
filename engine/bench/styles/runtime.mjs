import { launch } from "../../../scripts/game.mjs";
import { editor } from "./browser.mjs";
import { assets } from "./assets.mjs";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await launch(),
  samples = [];
const order = ["css", "tailwind", "stylex"];
try {
  for (const rate of [1, 4])
    for (let repeat = 0; repeat < 3; repeat++)
      for (const kind of [...order.slice(repeat), ...order.slice(0, repeat)]) {
        const page = await editor(b, assets(kind), false, 380);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate });
        await cdp.send("Performance.enable");
        const metrics = async () =>
          Object.fromEntries(
            (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
          );
        const measure = async (action, fn) => {
          const before = await metrics();
          await page.evaluate(() => {
            window.times = [];
            window.track = (t) => {
              times.push(t);
              window.frame = requestAnimationFrame(track);
            };
            window.frame = requestAnimationFrame(track);
          });
          const start = performance.now();
          await fn();
          const intervals = await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => {
                    cancelAnimationFrame(frame);
                    resolve(times.slice(1).map((t, i) => t - times[i]));
                  }),
                ),
              ),
          );
          const elapsed = performance.now() - start,
            after = await metrics();
          const ms = (name) => (after[name] - before[name]) * 1000;
          samples.push({
            kind,
            rate,
            repeat,
            action,
            elapsed,
            style: ms("RecalcStyleDuration"),
            layout: ms("LayoutDuration"),
            task: ms("TaskDuration"),
            frames: intervals.length,
            slow: intervals.filter((x) => x > 16.70001).length,
            intervals,
          });
        };
        await page.evaluate(() => window.release());
        await measure("mount", () => page.evaluate(() => window.setup()));
        const panel = (name) =>
          page.locator("[data-panel=" + name + "]").evaluate((el) => el.click());
        await measure("switch", async () => {
          for (const name of ["scene", "sound", "feel", "player", "scene"]) {
            await panel(name);
            await page.evaluate(() => new Promise(requestAnimationFrame));
          }
        });
        await page.locator(".scenery .tree-ind").last().click();
        const list = page.locator(".scenery");
        assert(await list.evaluate((el) => el.scrollHeight > el.clientHeight));
        await measure("scroll", () =>
          list.evaluate(async (el) => {
            for (let i = 0; i <= 12; i++) {
              el.scrollTop = i * 40;
              await new Promise(requestAnimationFrame);
            }
          }),
        );
        const handle = await page.locator(".handle").boundingBox();
        await page.mouse.move(handle.x + 4, 200);
        await measure("resize", async () => {
          await page.mouse.down();
          await page.mouse.move(handle.x + 95, 200, { steps: 12 });
          await page.mouse.up();
        });
        assert((await page.locator(".rail").boundingBox()).width < 340);
        await panel("feel");
        await page.getByRole("tab", { name: "Touch" }).evaluate((el) => el.click());
        await page.locator("[data-panel=scene]").evaluate((el) => el.click());
        await page.locator("button.section-title").first().click();
        const track = page.locator(".track:visible").first();
        const box = await track.boundingBox();
        await page.mouse.move(box.x + 5, box.y + box.height / 2);
        await measure("drag", async () => {
          await page.mouse.down();
          await page.mouse.move(box.x + box.width - 5, box.y + box.height / 2, { steps: 12 });
          await page.mouse.up();
        });
        await page.close();
        console.log(rate, repeat, kind);
      }
} finally {
  await b.close();
  writeFileSync(".scratch/runtime.json", JSON.stringify(samples));
}
