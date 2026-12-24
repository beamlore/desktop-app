import type { ModType } from "./api";

export const typeName: Record<ModType, string> = {
  vehicle: "Vehicle",
  map: "Map",
  ui: "UI app",
  sound: "Sound",
  mixed: "Vehicle and map",
  unknown: "Other",
};

export function size(bytes: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (bytes >= 1000 && i < units.length - 1) {
    bytes /= 1000;
    i++;
  }
  return `${bytes < 10 && i > 1 ? bytes.toFixed(1) : Math.round(bytes)} ${units[i]}`;
}

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function ago(seconds: number) {
  const diff = seconds - Date.now() / 1000;
  for (const [unit, length] of [["day", 86400], ["hour", 3600], ["minute", 60]] as const) {
    if (Math.abs(diff) >= length) {
      return unit === "day" && diff < -30 * 86400
        ? new Date(seconds * 1000).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })
        : relative.format(Math.round(diff / length), unit);
    }
  }
  return "just now";
}
