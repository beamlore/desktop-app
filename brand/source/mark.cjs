// The symbol: a B cut by a beam of light. 100 x 100 grid, slanted 14 degrees.
const K = Math.tan((14 * Math.PI) / 180);
const TOP = [["M", 10, 8], ["L", 62, 8], ["Q", 86, 8, 86, 28], ["Q", 86, 38, 79, 44], ["L", 10, 56], ["Z"]];
const LOW = [["M", 10, 64], ["L", 84, 51], ["Q", 92, 59, 92, 71], ["Q", 92, 92, 66, 92], ["L", 10, 92], ["Z"]];
const slant = (seg) => {
  const [c, ...n] = seg;
  const out = [c];
  for (let i = 0; i < n.length; i += 2) out.push(+(n[i] - K * n[i + 1] + 14).toFixed(2), n[i + 1]);
  return out;
};
const top = TOP.map(slant), low = LOW.map(slant);
const d = (p) => p.map(([c, ...n]) => c + n.join(" ")).join("");
module.exports = { top, low, dTop: d(top), dLow: d(low), path: d(top) + d(low) };
