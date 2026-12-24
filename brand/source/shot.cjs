// Renders a local HTML or SVG file to PNG (or PDF) with the installed Chrome.
// node shot.cjs <in> <out.png|out.pdf> <width> <height> [scale] [transparent]
const { chromium } = require("playwright-core");
const path = require("path");
const { pathToFileURL } = require("url");

(async () => {
  const [, , input, output, w, h, scale = "1", transparent] = process.argv;
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
  page.on("requestfailed", (r) => console.warn("missing:", r.url()));
  await page.goto(pathToFileURL(path.resolve(input)).href);
  await page.evaluate(() => document.fonts?.ready);
  if (output.endsWith(".pdf")) await page.pdf({ path: output, width: `${w}px`, height: `${h}px`, printBackground: true });
  else await page.screenshot({ path: output, omitBackground: !!transparent });
  await browser.close();
})();
