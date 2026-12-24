// Builds logo/*.svg and logo/png/*.png: node logos.cjs (fontkit and @resvg/resvg-js on NODE_PATH)
const fs = require("fs"), path = require("path"), fontkit = require("fontkit"), { Resvg } = require("@resvg/resvg-js");
const { path: B } = require("./mark.cjs");
const out = path.join(__dirname, "..", "logo"); fs.mkdirSync(path.join(out, "png"), { recursive: true });
const font = fontkit.openSync(path.join(__dirname, "../fonts/Saira.ttf")).getVariation({ wght: 600, wdth: 118 });
const word = (size) => { const run = font.layout("Beamlore"), k = size / font.unitsPerEm; let x = 0, d = "";
  run.glyphs.forEach((g, i) => { d += `<path transform="translate(${(x * k).toFixed(2)} 0) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${g.path.toSVG()}"/>`; x += run.positions[i].xAdvance - 6; }); return { d, w: x * k }; };
const svg = (w, h, b, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${defs}${b}</svg>`;
const ICE = "#EAF3FF", XENON = "#4DA3FF", INK = "#05070C";
// the symbol trimmed to its box: 8..92 high
const sym = (fill, s = 1, x = 0, y = 0) => `<path transform="translate(${x} ${y}) scale(${s}) translate(-1 -8)" fill="${fill}" d="${B}"/>`;
const w = word(74);
const lock = (m, t) => svg(Math.ceil(112 + w.w), 84, `${sym(m)}<g fill="${t}" transform="translate(112 68)">${w.d}</g>`);
const icon = (r) => svg(1024, 1024, `<rect width="1024" height="1024" rx="${r}" fill="url(#g)"/><g clip-path="url(#c)"><rect x="-200" y="438" width="1500" height="150" transform="rotate(-9.800 512 512)" fill="url(#b)"/></g>${sym("url(#f)", 6.6, 222, 235)}`,
  `<defs><clipPath id="c"><rect width="1024" height="1024" rx="${r}"/></clipPath><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#101A2C"/><stop offset="1" stop-color="#05070C"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1D66FF" stop-opacity="0"/><stop offset=".42" stop-color="#2F7BFF" stop-opacity=".55"/><stop offset=".5" stop-color="#EAF3FF"/><stop offset=".58" stop-color="#2F7BFF" stop-opacity=".55"/><stop offset="1" stop-color="#1D66FF" stop-opacity="0"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2F7BFF"/><stop offset=".5" stop-color="#CFE5FF"/><stop offset="1" stop-color="#2F7BFF"/></linearGradient></defs>`);
const files = { "beamlore-on-dark": lock(XENON, ICE), "beamlore-white": lock("#FFFFFF", "#FFFFFF"), "beamlore-black": lock(INK, INK), "beamlore-on-light": lock("#1257E6", INK),
  "symbol": svg(92, 84, sym(XENON)), "symbol-white": svg(92, 84, sym("#FFFFFF")), "symbol-black": svg(92, 84, sym(INK)), "app-icon": icon(228), "app-icon-square": icon(0),
  "favicon": svg(64, 64, `<rect width="64" height="64" rx="14" fill="#0B1322"/>${sym("#6DB4FF", .52, 8.500, 10)}`) };
for (const [n, s] of Object.entries(files)) { fs.writeFileSync(path.join(out, n + ".svg"), s); const W = n === "favicon" ? 256 : n.startsWith("app") || n.startsWith("sym") ? 1024 : 1600; fs.writeFileSync(path.join(out, "png", n + ".png"), new Resvg(s, { fitTo: { mode: "width", value: W } }).render().asPng()); }
for (const px of [16, 32]) fs.writeFileSync(path.join(out, "png", `favicon-${px}.png`), new Resvg(files.favicon, { fitTo: { mode: "width", value: px } }).render().asPng());
