import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { attempt, importPaths } from "./store";

export async function pickMods() {
  const paths = await open({ multiple: true, title: "Add mods", filters: [{ name: "Mods and profiles", extensions: ["zip", "beamlore"] }] });
  if (paths) await importPaths(paths);
}

export const visit = (url: string) => attempt(() => openUrl(url), "The page did not open");

export const REPOSITORY = "https://www.beamng.com/resources/";
export const BEAMMP = "https://beammp.com/";
export const SOURCE = "https://github.com/beamlore/desktop-app";
