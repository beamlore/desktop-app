import { memo, type ReactNode } from "react";
import { section, STATIONS, WHEEL } from "../car/shape";
import type { ModType } from "../lib/api";

/** Drawn stand-in for mods that ship without a picture. The same mod always gets the same drawing. */
export const Art = memo(function Art({ type, seed }: { type: ModType; seed: string }) {
  const random = dice(seed);
  const draw = { vehicle: car, mixed: car, map: hills, sound: wave, ui: gauge, unknown: truss }[type];
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden className="size-full bg-panel" fill="none" stroke="#4da3ff" strokeWidth="1" strokeLinejoin="round">
      {draw(random)}
    </svg>
  );
});

function dice(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (from: number, to: number) => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return from + ((h >>> 0) / 4294967296) * (to - from);
  };
}
type Random = ReturnType<typeof dice>;
const path = (points: [number, number][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

function car(random: Random): ReactNode {
  const [tall, long, high] = [random(0.72, 1.35), random(58, 68), random(0, 0.12)];
  const point = (x: number, y: number): [number, number] => [160 + x * long, 142 - (y > 0.88 ? 0.88 + (y - 0.88) * tall : y) * 64 - high * 64];
  const lines = STATIONS.map((x) => section(x).slice(2).filter((_, i) => i !== 1).map(([y]) => point(x, y)));
  const rows = lines[0].length;
  return (
    <>
      <path opacity=".75" d={Array.from({ length: rows }, (_, r) => path(lines.map((l) => l[r]))).join("")} />
      <path opacity=".3" d={lines.map((l, s) => path(l) + (lines[s + 1] ? l.slice(1).map((p, r) => path([p, lines[s + 1][r]])).join("") : "")).join("")} />
      {[WHEEL.front, WHEEL.rear].map((x) => (
        <g key={x} opacity=".8">
          <circle cx={160 + x * long} cy={142 - WHEEL.y * 64} r="21" fill="#05070c" />
          <circle cx={160 + x * long} cy={142 - WHEEL.y * 64} r="13" />
        </g>
      ))}
    </>
  );
}

function hills(random: Random): ReactNode {
  const waves = Array.from({ length: 4 }, () => [random(0.008, 0.035), random(0, 6), random(6, 20)]);
  const peak = random(90, 230);
  return Array.from({ length: 13 }, (_, r) => {
    const near = r / 12;
    const line: [number, number][] = [];
    for (let x = -4; x <= 324; x += 8) {
      const h = waves.reduce((n, [f, p, a], i) => n + Math.sin(x * f + p + r * (0.18 + i * 0.13)) * a, 0) + 62 * Math.exp(-(((x - peak) / 62) ** 2)) * (1 - near);
      line.push([x, 78 + near * 100 - Math.max(-6, h) * (0.55 + near * 0.25)]);
    }
    return <path key={r} fill="#0c111b" strokeOpacity={0.2 + near * 0.45} d={`${path(line)}L324 190L-4 190Z`} />;
  });
}

function wave(random: Random): ReactNode {
  const [a, b] = [random(0.03, 0.07), random(0, 6)];
  return <path strokeWidth="2" opacity=".65" d={Array.from({ length: 53 }, (_, i) => {
    const h = 4 + Math.abs(Math.sin(i * a * 2 + b) * Math.sin(i * 0.9 + b)) * 46 * Math.sin((i / 52) * Math.PI) + random(0, 6);
    return `M${4 + i * 6} ${90 - h}V${90 + h}`;
  }).join("")} />;
}

function gauge(random: Random): ReactNode {
  const turn = random(-2.2, 0.6);
  return (
    <>
      <path opacity=".6" d={Array.from({ length: 41 }, (_, i) => {
        const w = -3.67 + (i / 40) * 4.2;
        const from = i % 5 ? 56 : 48;
        return path([[160 + Math.cos(w) * from, 98 + Math.sin(w) * from], [160 + Math.cos(w) * 64, 98 + Math.sin(w) * 64]]);
      }).join("")} />
      <path strokeWidth="2.5" d={path([[160, 98], [160 + Math.cos(turn) * 46, 98 + Math.sin(turn) * 46]])} />
    </>
  );
}

function truss(random: Random): ReactNode {
  const p = Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c): [number, number] => [-10 + c * 48 + random(-9, 9), 12 + r * 52 + random(-9, 9)]));
  return <path opacity=".4" d={p.flatMap((row, r) => row.flatMap((q, c) => [p[r][c + 1], p[r + 1]?.[c], p[r + 1]?.[c + 1]].filter(Boolean).map((o) => path([q, o])))).join("")} />;
}
