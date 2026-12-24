// Renders the glass symbol with three.js in Chrome: node glass.cjs  (three and playwright-core on NODE_PATH)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright-core");
const three = path.dirname(path.dirname(require.resolve("three")));
const mark = require("./mark.cjs");
const srv = http.createServer((q, s) => {
  const u = q.url.split("?")[0];
  if (u === "/mark.json") return s.end(JSON.stringify({ top: mark.top, low: mark.low }));
  const f = u.startsWith("/three/") ? path.join(three, u.slice(7)) : path.join(__dirname, "glass.html");
  s.setHeader("content-type", f.endsWith(".js") ? "text/javascript" : "text/html");
  fs.createReadStream(f).on("error", () => { s.statusCode = 404; s.end(); }).pipe(s);
}).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const jobs = [["hero", "glass-hero.png", 1600, 1000, 2, "&x=0&s=1"], ["hero", "glass-app.png", 1476, 706, 2, "&x=2.35&s=.98"], ["hero", "glass-app-off.png", 1476, 706, 2, "&x=2.35&s=.98&off=1"], ["beam", "beam.png", 1600, 1000, 1, "&x=0&s=1"], ["icon", "icon.png", 1024, 1024, 1, ""]];
  for (const [mode, name, w, h, dpr, extra] of jobs) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    p.on("console", (m) => m.type() === "error" && console.log(m.text())); p.on("pageerror", (e) => console.log(e.message));
    await p.goto(`${base}?mode=${mode}${extra}`); await p.waitForFunction(() => document.title === "ready", null, { timeout: 90000 });
    await p.screenshot({ path: path.join(__dirname, "..", "images", name) }); await p.close(); console.log(name);
  }
  await b.close(); srv.close();
});
