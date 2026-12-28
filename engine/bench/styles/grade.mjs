import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launch } from "../../../scripts/game.mjs";
import { editor } from "./browser.mjs";
const b = await launch();
const base = resolve(process.argv[2]);
const rows = [];
try {
  for (const id of process.argv.slice(3)) {
    const n = Number(id.at(-1)),
      kind = id.slice(0, -1),
      cwd = base + "/" + id + "/engine";
    const result = { id };
    rows.push(result);
    const diff = spawnSync(
      "git",
      ["diff", "--no-index", "--no-prefix", "--", "src", cwd + "/src"],
      { cwd: ".scratch/" + kind, encoding: "utf8" },
    ).stdout;
    result.diff = diff
      .split(/^diff --git /m)
      .filter(
        (chunk) =>
          chunk &&
          !chunk.startsWith("src/styles/compiled.css ") &&
          !(kind !== "css" && chunk.startsWith("src/styles/ui.css ")),
      )
      .map((chunk) => "diff --git " + chunk.replaceAll(cwd.slice(1) + "/", ""))
      .join("");
    result.files = [...result.diff.matchAll(/^\+\+\+ (.*)/gm)].map((m) => m[1]);
    result.add = (result.diff.match(/^\+(?!\+\+)/gm) ?? []).length;
    result.del = (result.diff.match(/^-(?!--)/gm) ?? []).length;
    try {
      execFileSync("node_modules/.bin/tsc", ["--noEmit"], { cwd });
      result.types = true;
      const { bundle } = await import(cwd + "/build.mjs");
      const data = await bundle();
      result.build = true;
      for (const width of [256, 480]) {
        const p = await editor(b, data, n > 2, width);
        try {
          const tab = (label) =>
            p.getByRole("tab", { name: label, exact: true }).evaluate((el) => el.click());
          if (n === 1) {
            await p.locator("[data-panel=scene]").click();
            await p.locator(".scenery .tree-ind").last().click();
            const filter = p
              .locator(".check")
              .filter({ hasText: /select/i })
              .first();
            await filter.locator("input").press("Space");
            result.empty = await p.locator(".empty").first().innerText();
            await filter.locator("input").press("Space");
            await p.locator("[data-row]").first().click();
            await p
              .locator(".check")
              .filter({ hasText: /select/i })
              .first()
              .click();
          } else if (n === 2) {
            await p.locator("[data-panel=sound]").click();
            const star = p.locator('button[aria-label*="favorite" i]').first();
            if (!(await star.count())) await p.locator(".rail .tree-ind").first().click();
            await star.evaluate((el) => el.click());
            await tab("Mix");
            await tab("Library");
          } else {
            await tab(n === 5 ? "Lists" : n === 6 ? "Form" : "Text");
            if (n === 5) {
              const toggle = p.getByText("Compact rows", { exact: true });
              if (await toggle.count()) await toggle.click();
            }
            if (n === 6) await p.locator("input[aria-label=Name]").first().fill("");
            if (n === 4)
              await p
                .locator(".asset-summary")
                .first()
                .evaluate((el) => {
                  el.querySelector("strong,.asset-name").textContent = "Long asset title ".repeat(
                    15,
                  );
                });
          }
          await p.mouse.move(0, 0);
          await p.waitForTimeout(280);
          const info = await p.locator(".rail").evaluate((el) => ({
            asset: [...el.querySelectorAll(".asset-summary")].map((summary) => {
              const title = summary.querySelector("strong,.asset-name");
              return [
                !!summary.querySelector("img"),
                getComputedStyle(title).textOverflow,
                title.scrollWidth > title.clientWidth,
              ];
            }),
            text: el.innerText.slice(0, 270),
            rows: el.querySelectorAll("[data-row]").length,
            meters: [...el.querySelectorAll("[role=meter]")].map((x) =>
              x.getAttribute("aria-valuetext"),
            ),
            invalid: [...el.querySelectorAll("input[aria-invalid=true]")].map((x) =>
              x.getAttribute("aria-label"),
            ),
            height: el.querySelector(".tree-row")?.getBoundingClientRect().height,
            overflow: [...el.querySelectorAll(".parts-panel:not([hidden]),.section-body")].some(
              (x) => x.scrollWidth > x.clientWidth + 1,
            ),
          }));
          result[width] = info;
          await p.screenshot({ path: ".scratch/" + id + "-" + width + ".png" });
          if (n === 6) {
            info.fields = await p.locator("[aria-invalid=true]").evaluateAll((nodes) =>
              nodes.map((el) => {
                el.focus();
                const parent = el.closest(".nf,.input") ?? el.parentElement;
                const style = getComputedStyle(parent);
                return [
                  style.borderColor,
                  style.outline,
                  style.boxShadow,
                  el.getAttribute("aria-describedby"),
                  el.getAttribute("aria-errormessage"),
                ];
              }),
            );
          }
          if (n === 1) {
            await p
              .locator('[aria-label*="Clear" i]')
              .first()
              .evaluate((el) => el.click());
            info.cleared = await p.locator(".scenery [data-row]").count();
          }
          if (n === 2) {
            await p
              .locator(
                'button[aria-label*="favorite" i][aria-pressed=true],button[aria-label*="remove" i][aria-label*="favorite" i]',
              )
              .first()
              .evaluate((el) => el.click());
            info.removed = await p.locator(".rail").innerText();
          }
        } finally {
          await p.close();
        }
      }
    } catch (e) {
      result.error = e.message.slice(0, 190);
    }
    console.log(id, result.error ?? JSON.stringify(result[256]));
    writeFileSync(".scratch/" + id + ".json", JSON.stringify(result));
  }
} finally {
  await b.close();
}
