// Renders the pictures of the installer from the car of the app, so both always look the same.
// NODE_PATH=<folder with playwright-core> node installer/art/render.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "vite";
const { chromium } = createRequire(import.meta.url)("playwright-core");

const [W, H] = [760, 480]; // the window, see src/main.rs
const root = resolve(import.meta.dirname, "../..");
const out = import.meta.dirname;
const temp = mkdtempSync(join(tmpdir(), "beamlore-art-"));

const entry = join(temp, "entry.ts");
writeFileSync(entry, `export { createCar } from ${JSON.stringify(join(root, "src/car/scene.ts").replaceAll("\\", "/"))};
export { buildCar, WHEEL } from ${JSON.stringify(join(root, "src/car/shape.ts").replaceAll("\\", "/"))};
export { ShaderMaterial, DoubleSide, Vector3, Color } from "three";`);
await build({
  root, configFile: false, logLevel: "error",
  resolve: { alias: { three: join(root, "node_modules/three") } },
  plugins: [{
    name: "open-scene",
    transform(code, id) {
      if (!id.endsWith("car/scene.ts")) return;
      // The app has no use for the inner parts, the pictures do
      const next = code.replace(/return \{\s*light\(state, flicker\)/, "return { parts: { renderer, scene, camera, turn, car, ground, shade, lamps, beams, dots, step }, light(state, flicker)");
      if (next === code) throw new Error("scene.ts changed, adjust the replacement");
      return next;
    },
  }],
  build: { outDir: temp, emptyOutDir: false, minify: false, lib: { entry, formats: ["iife"], name: "art", fileName: () => "art.js" } },
});

// Drawn by the processor, so it looks the same on every computer
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.error(e.message));
await page.setContent(`<body style="margin:0"><canvas style="display:block;width:${W}px;height:${H}px"></canvas>`);
await page.addScriptTag({ path: join(temp, "art.js") });
const drawing = readFileSync(join(root, "brand/logo/beamlore-on-dark.svg"), "utf8").replace("<svg ", '<svg width="474" height="84" ');
const result = await page.evaluate(async ([W, H, drawing]) => {
  const { createCar, buildCar, WHEEL, ShaderMaterial, DoubleSide, Vector3, Color } = window.art;
  const canvas = document.querySelector("canvas");
  const made = createCar(canvas, { still: true, onDamage() {} });
  await new Promise((r) => setTimeout(r, 1200));
  const { renderer, scene, camera, turn, car, ground, shade, step } = made.parts;
  const settle = () => { for (let i = 0; i < 900; i++) step(1 / 90); };
  const shot = (type, quality) => (renderer.render(scene, camera), canvas.toDataURL(type, quality).split(",")[1]);

  made.light("off"); settle();
  const dark = shot("image/jpeg", 0.93);
  made.light("on"); settle();
  const lit = shot("image/jpeg", 0.93);
  made.light("off"); settle();
  turn.visible = false;
  const empty = shot("image/jpeg", 0.93);
  turn.visible = true;

  // Red: how far along the car every point is, 0 at the tail and 1 at the nose. Green: whether it is the car
  const [tail, nose] = [-2.15, 2.15];
  const along = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { isCar: { value: 0 }, back: { value: turn.matrixWorld.clone().invert() } },
    vertexShader: "uniform mat4 back; varying float a; void main(){ vec4 w = modelMatrix*vec4(position,1.); a = ((back*w).x - (" + tail + ")) / " + (nose - tail) + "; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: "uniform float isCar; varying float a; void main(){ gl_FragColor = vec4(clamp(a,0.,1.), isCar, 0., 1.); }",
  });
  for (const l of made.parts.lamps) l.g.visible = false;
  shade.visible = made.parts.beams.visible = made.parts.dots.visible = false;
  scene.overrideMaterial = along;
  ground.onBeforeRender = () => { along.uniforms.isCar.value = 0; along.uniformsNeedUpdate = true; };
  turn.traverse((o) => { o.onBeforeRender = () => { along.uniforms.isCar.value = 1; along.uniformsNeedUpdate = true; }; });
  renderer.setClearColor(new Color(1, 0, 0));
  renderer.render(scene, camera);
  const flat = document.createElement("canvas");
  [flat.width, flat.height] = [canvas.width, canvas.height];
  const pen = flat.getContext("2d", { willReadFrequently: true });
  pen.drawImage(canvas, 0, 0);
  const picture = pen.getImageData(0, 0, flat.width, flat.height);
  const px = picture.data;
  // Mixed pixels around the car take over its value, or they would change at the wrong moment
  let known = new Uint8Array(px.length / 4).map((_, i) => px[i * 4 + 1] > 250);
  for (let round = 0; round < 4; round++) {
    const next = known.slice(); // one pixel further each round
    for (let i = flat.width; i < known.length - flat.width; i++) {
      const from = known[i] ? 0 : [-1, 1, -flat.width, flat.width].find((d) => known[i + d]);
      if (from) [px[i * 4], next[i]] = [px[(i + from) * 4], 1];
    }
    known = next;
  }
  pen.putImageData(picture, 0, 0);
  const map = flat.toDataURL("image/png").split(",")[1];

  const image = new Image();
  image.src = "data:image/svg+xml;base64," + btoa(drawing);
  await image.decode();
  [flat.width, flat.height] = [474, 84];
  pen.drawImage(image, 0, 0);
  const logo = flat.toDataURL("image/png").split(",")[1];

  // Beams on the screen
  const s = buildCar();
  const point = (x, y, z) => { const v = turn.localToWorld(new Vector3(x, y, z)); const far = v.distanceTo(camera.position); v.project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, far]; };
  const node = (i) => [s.nodes[i * 3], s.nodes[i * 3 + 1], s.nodes[i * 3 + 2]];
  const lines = [];
  const add = (a, b, tone) => {
    const [p, q] = a[0] <= b[0] ? [a, b] : [b, a];
    const [i, j] = [point(...p), point(...q)];
    const near = Math.min(1, Math.max(0.3, 1 - ((i[2] + j[2]) / 2 - camera.position.length() + 0.9) / 2.2));
    lines.push([i[0], i[1], j[0], j[1], (p[0] - tail) / (nose - tail), (q[0] - tail) / (nose - tail), Math.min(1.5, tone) * near]);
  };
  for (const [a, b, tone] of s.beams) add(node(a), node(b), tone);
  for (const x of [WHEEL.front, WHEEL.rear]) for (const side of [1, -1]) for (const [r, n] of [[WHEEL.radius, 36], [WHEEL.radius - 0.1, 28]]) {
    const at = (i) => [x + Math.cos(i / n * Math.PI * 2) * r, WHEEL.y + Math.sin(i / n * Math.PI * 2) * r, (WHEEL.track + WHEEL.width / 2) * side];
    for (let i = 0; i < n; i++) add(at(i), at(i + 1), 0.9);
  }
  return { dark, lit, empty, map, logo, lines };
}, [W, H, drawing]);
await browser.close();
for (const n of ["dark", "lit", "empty"]) writeFileSync(join(out, `${n}.jpg`), Buffer.from(result[n], "base64"));
for (const n of ["map", "logo"]) writeFileSync(join(out, `${n}.png`), Buffer.from(result[n], "base64"));
writeFileSync(join(out, "beams.bin"), Buffer.from(new Float32Array(result.lines.flat()).buffer));
rmSync(temp, { recursive: true, force: true });
console.log(result.lines.length, "beams");
