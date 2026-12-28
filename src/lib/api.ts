import { invoke } from "@tauri-apps/api/core";

export type ModType = "vehicle" | "map" | "ui" | "sound" | "mixed" | "unknown";

export interface Mod {
  id: string;
  name: string;
  fileName: string;
  size: number;
  modType: ModType;
  dateAdded: number;
  author: string | null;
  version: string | null;
  thumb: string | null;
  missing: boolean;
}

export interface Profile {
  id: string;
  name: string;
  mods: { modId: string; enabled: boolean }[];
  createdAt: number;
  updatedAt: number;
  lastPlayed: number | null;
}

export interface Setup {
  exe: string | null;
  userFolder: string | null;
  version: string | null;
  exeIsCustom: boolean;
  userFolderIsCustom: boolean;
  companion: boolean;
  companionVersion: string | null;
  /** Null when this build has no Discord application */
  discord: boolean | null;
  /** Start in VR. Null on a PC without VR software */
  vr: boolean | null;
  beammp: string | null;
  beammpVersion: string | null;
  /** Beamlore can fetch BeamMP by itself on this system */
  beammpInstallable: boolean;
  thumbs: string;
}

export interface GameState {
  running: boolean;
  beammpRunning: boolean;
  status: {
    gameState: string | null;
    level: { name: string | null; isLoaded: boolean } | null;
    vehicle: { name: string | null } | null;
    multiplayer: {
      isOnline: boolean;
      isConnecting: boolean;
      serverName: string | null;
      players: number | null;
      maxPlayers: number | null;
      ping: number | null;
    } | null;
    drive: { session: { distance: number; topSpeed: number; crashes: number; hardest: number } } | null;
  } | null;
}

export interface FoundMod {
  path: string;
  name: string;
  size: number;
  modType: ModType;
  modified: number;
  origin: "downloads" | "game";
}

export interface ImportResult {
  file: string;
  libraryMod: Mod | null;
  duplicate: boolean;
  error: string | null;
}

export interface Conflict {
  mods: [string, string];
  files: number;
  example: string;
}

export interface Server {
  name: string;
  description: string;
  owner: string;
  map: string;
  ip: string;
  port: number;
  players: number;
  maxPlayers: number;
  mods: number;
  modsSize: number;
  tags: string;
  location: string;
  playerNames: string[];
  official: boolean;
  password: boolean;
}

export interface LogEntry {
  timestamp: number;
  level: "info" | "warning" | "error" | "debug";
  message: string;
  details: string | null;
}

type Target = Pick<Server, "ip" | "port" | "name">;

export const api = {
  setup: () => invoke<Setup>("get_setup"),
  setGameExe: (path: string | null) => invoke<void>("set_game_exe", { path }),
  setUserFolder: (path: string | null) => invoke<void>("set_user_folder", { path }),
  setBeammpPath: (path: string | null) => invoke<void>("set_beammp_path", { path }),
  setCompanion: (on: boolean) => invoke<void>("set_companion", { on }),
  setDiscord: (on: boolean) => invoke<void>("set_discord", { on }),
  setVr: (on: boolean) => invoke<void>("set_vr", { on }),
  openPlace: (place: "library" | "mods" | "game" | "data") => invoke<void>("open_place", { place }),
  pollGame: () => invoke<GameState>("poll_game"),
  launch: (profileId: string, multiplayer: boolean, server?: Target) =>
    invoke<{ mods: number; missing: string[]; firstStart: boolean }>("launch", { profileId, multiplayer, server: server ?? null }),

  library: () => invoke<{ mods: Mod[] }>("get_library"),
  importMods: (paths: string[], moveFromGame = false) => invoke<ImportResult[]>("import_mods", { paths, moveFromGame }),
  renameMod: (id: string, name: string) => invoke<void>("rename_mod", { id, name }),
  deleteMods: (ids: string[]) => invoke<void>("delete_mods", { ids }),
  revealMod: (id: string) => invoke<void>("reveal_mod", { id }),
  findMods: () => invoke<FoundMod[]>("find_mods"),

  profiles: () => invoke<{ profiles: Profile[]; activeProfileId: string }>("get_profiles"),
  createProfile: (name: string, copyFrom?: string) => invoke<Profile>("create_profile", { name, copyFrom: copyFrom ?? null }),
  renameProfile: (id: string, name: string) => invoke<void>("rename_profile", { id, name }),
  deleteProfile: (id: string) => invoke<void>("delete_profile", { id }),
  setActiveProfile: (id: string) => invoke<void>("set_active_profile", { id }),
  setProfileMods: (id: string, modIds: string[], state: "on" | "off" | "out") =>
    invoke<Profile>("set_profile_mods", { id, modIds, state }),
  findConflicts: (id: string) => invoke<Conflict[]>("find_conflicts", { id }),
  exportProfile: (id: string, path: string) => invoke<void>("export_profile", { id, path }),
  importProfile: (path: string) => invoke<Profile>("import_profile", { path }),

  servers: () => invoke<Server[]>("get_servers"),
  joinRunning: (server: Target) => invoke<"joining" | "singlePlayer" | "silent">("join_running", { server }),
  installBeammp: () => invoke<void>("install_beammp"),

  appLog: () => invoke<LogEntry[]>("get_app_log"),
  clearAppLog: () => invoke<void>("clear_app_log"),
  gameLog: () => invoke<LogEntry[]>("get_game_log"),
  revealGameLog: () => invoke<void>("reveal_game_log"),
};
