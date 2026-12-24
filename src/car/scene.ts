import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Points, PointsMaterial, Raycaster,
  RepeatWrapping, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, ACESFilmicToneMapping,
} from "three";
import { buildCar, WHEEL, type Part } from "./shape";

const NIGHT = 0x05070c;
const XENON = new Color(0x4da3ff);
const EMBER = new Color(0xff6a55);

export type Light = "off" | "hint" | "on";

export interface CarScene {
  light(state: Light, flicker?: boolean): void;
  repair(): void;
  dispose(): void;
}

export function createCar(canvas: HTMLCanvasElement, options: { still: boolean; onDamage: (damaged: boolean) => void }): CarScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(NIGHT);
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const camera = new PerspectiveCamera(27, 1, 0.1, 60);
  scene.environment = studio(renderer);

  // ---- Car
  const shape = buildCar();
  const count = shape.nodes.length / 3;
  const rest = shape.nodes;
  const bent = new Float32Array(rest.length); // stays
  const swing = new Float32Array(rest.length); // springs back
  const speed = new Float32Array(rest.length);
  const now = new Float32Array(rest);
  const place = new BufferAttribute(now, 3);
  const links: number[][] = Array.from({ length: count }, () => []);
  for (const [a, b] of shape.beams) links[a].push(b), links[b].push(a);

  const turn = new Group();
  const car = new Group();
  turn.add(car);
  scene.add(turn);

  const paint = new MeshStandardMaterial({ color: 0x1a2c4a, metalness: 0.8, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const look: Record<Part, MeshStandardMaterial> = {
    body: paint,
    glass: new MeshStandardMaterial({ color: 0x020408, metalness: 0.9, roughness: 0.08, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    lamp: new MeshStandardMaterial({ color: 0x0a1424, emissive: 0x9cc8ff, emissiveIntensity: 0.12, roughness: 0.2 }),
    tail: new MeshStandardMaterial({ color: 0x200806, emissive: 0xff6a55, emissiveIntensity: 0.25, roughness: 0.3 }),
    under: new MeshStandardMaterial({ color: 0x020306, roughness: 1, side: DoubleSide }),
  };
  const panels = (Object.keys(look) as Part[]).map((part) => {
    const g = new BufferGeometry();
    g.setAttribute("position", place);
    g.setIndex(shape.faces.filter((f) => f.part === part).flatMap((f) => f.at));
    g.computeVertexNormals();
    const mesh = new Mesh(g, look[part]);
    mesh.frustumCulled = false;
    car.add(mesh);
    return mesh;
  });

  const beamPlace = new BufferAttribute(new Float32Array(shape.beams.length * 6), 3);
  const beamColor = new BufferAttribute(new Float32Array(shape.beams.length * 6), 3);
  const length = shape.beams.map(([a, b]) => distance(rest, a, b));
  const beamGeometry = new BufferGeometry().setAttribute("position", beamPlace).setAttribute("color", beamColor);
  const beams = new LineSegments(beamGeometry, new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const nodeGeometry = new BufferGeometry().setAttribute("position", place);
  const dots = new Points(nodeGeometry, new PointsMaterial({ color: 0x9fd0ff, size: 0.011, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }));
  beams.frustumCulled = dots.frustumCulled = false;
  car.add(beams, dots);

  for (const x of [WHEEL.front, WHEEL.rear]) for (const side of [1, -1]) turn.add(wheel(x, side));

  // ---- Lights. Every lamp follows the panel it sits on
  const rayMaterial = new ShaderMaterial({
    uniforms: { power: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: "varying float d; varying vec3 n; varying vec3 v; void main(){ d = uv.y; vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); gl_Position = projectionMatrix*p; }",
    fragmentShader: "uniform float power; varying float d; varying vec3 n; varying vec3 v; void main(){ float edge = pow(abs(dot(n,v)), 2.2); float a = pow(d, 3.) * edge * power * .34; gl_FragColor = vec4(vec3(.42,.68,1.)*a, a); }",
  });
  const lamps = [1, -1].map((side) => {
    const g = new Group();
    const spot = new Vector3(1.99, 0.565, 0.47 * side);
    const ray = new Mesh(new CylinderGeometry(0.05, 0.95, 4.4, 40, 1, true).translate(0, -2.2, 0).rotateZ(Math.PI / 2), rayMaterial);
    ray.rotation.z = -0.035;
    ray.rotation.y = -0.06 * side;
    g.add(ray);
    g.position.copy(spot);
    const light = new SpotLight(0x9cc8ff, 0, 18, 0.62, 1, 1);
    light.target.position.set(3.4, -0.56, 0.2 * side);
    g.add(light, light.target);
    car.add(g);
    const near = [...Array(count).keys()].sort((a, b) => toPoint(rest, a, spot) - toPoint(rest, b, spot)).slice(0, 4);
    return { g, spot, near, light };
  });

  // ---- Ground
  const ground = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: grid(), color: 0x8fa6c8, roughness: 0.85, metalness: 0, envMapIntensity: 0.12, transparent: true, alphaMap: vignette(false) }));
  const shade = new Mesh(new PlaneGeometry(5.6, 3.1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.9, alphaMap: vignette(true), depthWrite: false }));
  shade.position.y = 0.004;
  turn.add(shade);
  scene.add(ground);

  // ---- Motion
  let angle = Math.PI + 0.66;
  let spin = 0;
  let power = 0;
  let goal = 0;
  let igniting = 0;
  const lean = { x: 0, z: 0, vx: 0, vz: 0 };
  let frame = 0;
  let last = 0;
  let busy = false;
  let damaged = false;

  function step(dt: number) {
    let energy = 0;
    if (busy) {
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 3; k++) {
          const j = i * 3 + k;
          let around = 0;
          for (const l of links[i]) around += swing[l * 3 + k];
          speed[j] += ((around / links[i].length - swing[j]) * 2600 - swing[j] * 420) * dt;
          speed[j] *= Math.exp(-9 * dt);
        }
      }
      for (let j = 0; j < swing.length; j++) {
        swing[j] += speed[j] * dt;
        energy = Math.max(energy, Math.abs(swing[j]), Math.abs(speed[j]) * 0.02);
      }
      if (energy < 0.0004) {
        swing.fill(0);
        speed.fill(0);
        busy = false;
      }
      shapeUp();
    }
    for (const [p, v] of [["x", "vx"], ["z", "vz"]] as const) {
      lean[v] += (-lean[p] * 130 - lean[v] * 7) * dt;
      lean[p] += lean[v] * dt;
    }
    car.rotation.set(lean.x, 0, lean.z);
    car.position.y = -Math.abs(lean.x) * 0.2;
    spin *= Math.exp(-5 * dt);
    if (!dragging) angle += spin * dt;
    turn.rotation.y = angle;

    if (igniting > 0) {
      igniting -= dt;
      const t = 0.5 - igniting;
      power = t < 0.07 ? 0.8 : t < 0.16 ? 0.08 : t < 0.22 ? 0.65 : t < 0.3 ? 0.15 : 1;
    } else power += (goal - power) * Math.min(1, dt * 7);
    look.lamp.emissiveIntensity = 0.12 + power * 9;
    look.tail.emissiveIntensity = 0.25 + power * 2.2;
    rayMaterial.uniforms.power.value = power;
    for (const l of lamps) l.light.intensity = power * 95;
    return busy || igniting > 0 || Math.abs(goal - power) > 0.003 || Math.abs(spin) > 0.01 || Math.abs(lean.vx) + Math.abs(lean.vz) + Math.abs(lean.x) + Math.abs(lean.z) > 0.0008;
  }

  function shapeUp() {
    for (let j = 0; j < now.length; j++) now[j] = rest[j] + bent[j] + swing[j];
    place.needsUpdate = true;
    for (const p of panels) p.geometry.computeVertexNormals();
    const c = new Color();
    shape.beams.forEach(([a, b, tone], i) => {
      const strain = Math.min(1, Math.abs(distance(now, a, b) / length[i] - 1) * 4);
      c.copy(XENON).lerp(EMBER, strain > 0.1 ? Math.min(1, strain * 1.6) : 0).multiplyScalar(tone * (1 + strain));
      for (const [n, o] of [[a, 0], [b, 1]]) {
        beamPlace.setXYZ(i * 2 + o, now[n * 3], now[n * 3 + 1], now[n * 3 + 2]);
        beamColor.setXYZ(i * 2 + o, c.r, c.g, c.b);
      }
    });
    beamPlace.needsUpdate = beamColor.needsUpdate = true;
    for (const l of lamps) {
      l.g.position.copy(l.spot);
      for (const n of l.near) l.g.position.add(new Vector3(now[n * 3] - rest[n * 3], now[n * 3 + 1] - rest[n * 3 + 1], now[n * 3 + 2] - rest[n * 3 + 2]).multiplyScalar(1 / l.near.length));
    }
  }

  function draw(t: number) {
    frame = 0;
    const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016);
    last = t;
    let more = false;
    for (let i = 0; i < 3; i++) more = step(dt / 3);
    renderer.render(scene, camera);
    if (more || dragging) wake();
    else last = 0; // stands still and costs nothing until something happens
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  // ---- Hit and turn
  const ray = new Raycaster();
  const aim = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    return ray.intersectObjects(panels, false)[0];
  };
  function hit(point: Vector3, direction: Vector3) {
    const p = car.worldToLocal(point.clone());
    const d = direction.clone().transformDirection(car.matrixWorld.clone().invert());
    for (let i = 0; i < count; i++) {
      const far = toPoint(rest, i, p, bent);
      if (far > 0.75) continue;
      const force = Math.exp(-(far * far) / 0.06);
      const rough = 0.65 + 0.7 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1);
      for (const [k, v] of [d.x, d.y, d.z].entries()) {
        const j = i * 3 + k;
        const push = v * force * rough * 0.62;
        // Metal gives way less the more it is bent already
        bent[j] += push / (1 + Math.abs(bent[j]) * 6);
        if (!options.still) speed[j] += push * 22;
      }
      bent[i * 3 + 1] = Math.max(bent[i * 3 + 1], 0.06 - rest[i * 3 + 1]);
    }
    if (!options.still) {
      lean.vx += d.z * 0.55;
      lean.vz += -d.x * 0.3 + d.y * p.x * 0.12;
    }
    busy = true;
    if (!damaged) options.onDamage((damaged = true));
    wake();
  }

  let dragging: { x: number; angle: number; moved: boolean; t: number } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    dragging = { x: e.clientX, angle, moved: false, t: e.timeStamp };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return void (canvas.style.cursor = aim(e) ? "crosshair" : "grab");
    const dx = e.clientX - dragging.x;
    if (Math.abs(dx) > 4) dragging.moved = true;
    if (!dragging.moved) return;
    const next = dragging.angle + dx * 0.008;
    spin = options.still ? 0 : (next - angle) / Math.max(0.008, (e.timeStamp - dragging.t) / 1000);
    spin = Math.max(-5, Math.min(5, spin));
    dragging.t = e.timeStamp;
    angle = next;
    canvas.style.cursor = "grabbing";
    wake();
  };
  const up = (e: PointerEvent) => {
    if (dragging && !dragging.moved) {
      const found = aim(e);
      if (found) hit(found.point, ray.ray.direction);
    }
    dragging = null;
    wake();
  };
  const cancel = () => void (dragging = null);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", cancel);

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // The car stands in the right part of the window, next to the profiles
    camera.position.set(0, 1.35, Math.max(9.6, 15.4 / camera.aspect));
    camera.lookAt(0, 0.72, 0);
    camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    camera.updateProjectionMatrix();
    wake();
  });
  resize.observe(canvas);
  shapeUp();

  return {
    light(state, flicker) {
      goal = state === "on" ? 1 : state === "hint" ? 0.35 : 0;
      if (flicker && !options.still) igniting = 0.5;
      wake();
    },
    repair() {
      // Springs back into shape instead of jumping
      for (let j = 0; j < bent.length; j++) swing[j] += options.still ? 0 : bent[j];
      bent.fill(0);
      busy = true;
      options.onDamage((damaged = false));
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      frame = -1;
      resize.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      renderer.dispose();
    },
  };
}

function distance(a: Float32Array, i: number, j: number) {
  return Math.hypot(a[i * 3] - a[j * 3], a[i * 3 + 1] - a[j * 3 + 1], a[i * 3 + 2] - a[j * 3 + 2]);
}
function toPoint(a: Float32Array, i: number, p: Vector3, plus?: Float32Array) {
  const j = i * 3;
  return Math.hypot(a[j] + (plus?.[j] ?? 0) - p.x, a[j + 1] + (plus?.[j + 1] ?? 0) - p.y, a[j + 2] + (plus?.[j + 2] ?? 0) - p.z);
}

function wheel(x: number, side: number) {
  const g = new Group();
  const { radius, width, y, track } = WHEEL;
  const rubber = new MeshStandardMaterial({ color: 0x04060a, roughness: 0.75 });
  const metal = new MeshStandardMaterial({ color: 0x2a3b57, metalness: 0.9, roughness: 0.3 });
  const tyre = new Mesh(new TorusGeometry(radius - 0.075, 0.078, 14, 48).scale(1, 1, width / 0.156), rubber);
  const barrel = new Mesh(new CylinderGeometry(radius - 0.09, radius - 0.09, width * 0.7, 40, 1, true).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0x05080f, metalness: 0.6, roughness: 0.5, side: DoubleSide }));
  const rim = new Mesh(new TorusGeometry(radius - 0.098, 0.012, 8, 48), metal);
  rim.position.z = (width / 2 - 0.02) * side;
  g.add(tyre, barrel, rim);
  for (let i = 0; i < 8; i++) {
    const spoke = new Mesh(new BoxGeometry(0.03, radius - 0.1, 0.022).translate(0, (radius - 0.1) / 2, 0), metal);
    spoke.rotation.z = (i / 8) * Math.PI * 2;
    spoke.position.z = (width / 2 - 0.035) * side;
    g.add(spoke);
  }
  const hub = new Mesh(new CylinderGeometry(0.045, 0.045, 0.04, 20).rotateX(Math.PI / 2), metal);
  hub.position.z = (width / 2 - 0.025) * side;
  g.add(hub);
  g.position.set(x, y, track * side);
  return g;
}

/** A dark studio with a few long lamps, only seen as reflections on the paint */
function studio(renderer: WebGLRenderer) {
  const room = new Scene();
  room.background = new Color(0x04060b);
  const lamp = (w: number, h: number, at: [number, number, number], color: number, power: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp(9, 0.9, [0, 6, 1.5], 0xcfe4ff, 9);
  lamp(12, 0.7, [-3, 2.2, 8], 0xa9d0ff, 5);
  lamp(14, 2.2, [-2, 0.4, 9], 0x1c4f9e, 0.9);
  lamp(1.2, 5, [-8, 2.5, 3], 0x4da3ff, 6);
  lamp(1, 5, [8, 2.5, 1], 0x4da3ff, 7);
  lamp(8, 1.6, [1, 3, -8], 0x1257e6, 9);
  const maker = new PMREMGenerator(renderer);
  const map = maker.fromScene(room, 0.02).texture;
  maker.dispose();
  return map;
}

/** The ground of the BeamNG test map: a plain grid */
function grid() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1a2232";
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#4a5f80";
  g.fillRect(0, 0, 512, 5);
  g.fillRect(0, 0, 5, 512);
  g.fillStyle = "#263348";
  for (let i = 1; i < 4; i++) g.fillRect(i * 128, 0, 2, 512), g.fillRect(0, i * 128, 512, 2);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(20, 20);
  t.anisotropy = 8;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function vignette(tight: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, "#fff");
  r.addColorStop(tight ? 0.55 : 0.12, tight ? "#ddd" : "#ccc");
  r.addColorStop(tight ? 0.8 : 0.3, tight ? "#444" : "#333");
  r.addColorStop(tight ? 1 : 0.5, "#000");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return new CanvasTexture(c);
}
