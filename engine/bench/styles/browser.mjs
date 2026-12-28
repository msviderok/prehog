import { readFileSync } from "node:fs";
import { fixture } from "./fixture.mjs";
export async function editor(browser, assets, playground, width) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(3000);
  page.on("pageerror", (e) => console.error(e.message.slice(0, 160)));
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><style>body{margin:0;background:#333}main{position:fixed;inset:0}</style><div data-game-frame style="position:fixed;inset:0"></div><main></main>',
      });
    if (path.endsWith("/slots.js"))
      return route.fulfill({
        body: readFileSync(".scratch/slots.js"),
        contentType: "text/javascript",
      });
    let body = assets.get(path.slice("/engine/".length));
    if (path.endsWith("/editor.js") && process.env.PROBE)
      body = body
        .toString()
        .replace(/return (\w+)\.asking\(\);/, "window.inspector=$1;return $1.asking();");
    return body
      ? route.fulfill({
          body,
          contentType: path.endsWith(".js") ? "text/javascript" : "font/woff2",
        })
      : route.fulfill({ json: [] });
  });
  await page.goto("http://localhost/");
  await page.addStyleTag({ content: readFileSync(".scratch/slots.css", "utf8") });
  await page.evaluate(fixture, { playground, width });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
