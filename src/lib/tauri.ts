import { invoke } from "@tauri-apps/api/core";
import type { BeamNGInfo, BeamMPInfo, BeamMPServer, ModInfo, ModPreview } from "@/types";

// BeamNG detection commands
export async function detectBeamNG(): Promise<BeamNGInfo> {
  return invoke("detect_beamng");
}

export async function getBeamNGVersions(): Promise<string[]> {
  return invoke("get_beamng_versions");
}

export async function setActiveVersion(version: string): Promise<void> {
  return invoke("set_active_version", { version });
}

export async function getModsPath(version: string): Promise<string> {
  return invoke("get_mods_path", { version });
}

export async function openModsFolder(version: string): Promise<void> {
  return invoke("open_mods_folder", { version });
}

export async function openBeamNGFolder(): Promise<void> {
  return invoke("open_beamng_folder");
}

// Mod operations
export async function getMods(version: string): Promise<ModInfo[]> {
  return invoke("get_mods", { version });
}

export async function enableMod(path: string): Promise<ModInfo> {
  return invoke("enable_mod", { path });
}

export async function disableMod(path: string): Promise<ModInfo> {
  return invoke("disable_mod", { path });
}

export async function deleteMod(path: string): Promise<void> {
  return invoke("delete_mod", { path });
}

export async function previewMod(
  filePath: string,
  version: string
): Promise<ModPreview> {
  return invoke("preview_mod", { filePath, version });
}

export async function importMod(
  sourcePath: string,
  version: string,
  replace: boolean
): Promise<ModInfo> {
  return invoke("import_mod", { sourcePath, version, replace });
}

// BeamMP commands
export async function detectBeamMP(): Promise<BeamMPInfo> {
  return invoke("detect_beammp");
}

export async function isBeamMPInstalled(): Promise<boolean> {
  return invoke("is_beammp_installed");
}

export async function getBeamMPLauncherPath(): Promise<string | null> {
  return invoke("get_beammp_launcher_path");
}

export async function setBeamMPLauncherPath(path: string | null): Promise<void> {
  return invoke("set_beammp_launcher_path", { path });
}

export async function fetchBeamMPServers(): Promise<BeamMPServer[]> {
  return invoke("fetch_beammp_servers");
}

export async function launchBeamMP(profileId: string, version: string): Promise<void> {
  return invoke("launch_beammp", { profileId, version });
}

export async function isBeamMPRunning(): Promise<boolean> {
  return invoke("is_beammp_running");
}

export interface BeamMPConnectCommand {
  ip: string;
  port: number;
  name?: string;
}

export async function sendBeamMPConnect(server: BeamMPConnectCommand): Promise<void> {
  return invoke("send_beammp_connect", { server });
}
