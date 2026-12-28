import { create } from "zustand";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api, type Conflict, type FoundMod, type GameState, type Mod, type Profile, type Server, type Setup } from "./api";
import { count } from "./format";

export type Page = "play" | "mods" | "servers" | "logs" | "settings";

export interface Toast {
  id: number;
  text: string;
  detail?: string;
  bad?: boolean;
}

interface State {
  page: Page;
  ready: boolean;
  fatal: string | null;
  setup: Setup | null;
  mods: Mod[];
  profiles: Profile[];
  activeId: string;
  conflicts: Conflict[];
  found: FoundMod[];
  game: GameState;
  /** Set from pressing launch until the game shows up */
  starting: boolean;
  /** The pointer is on the launch button */
  aiming: boolean;
  importing: boolean;
  installingBeammp: boolean;
  /** A newer Beamlore. Ready means it is downloaded and waits for a restart */
  update: { version: string; ready: boolean } | null;
  toasts: Toast[];
}

export const useStore = create<State>(() => ({
  page: "play",
  ready: false,
  fatal: null,
  setup: null,
  mods: [],
  profiles: [],
  activeId: "",
  conflicts: [],
  found: [],
  game: { running: false, beammpRunning: false, status: null },
  starting: false,
  aiming: false,
  importing: false,
  installingBeammp: false,
  update: null,
  toasts: [],
}));

const set = useStore.setState;
const get = useStore.getState;

export const go = (page: Page) => set({ page });
export const activeProfile = (s: State) => s.profiles.find((p) => p.id === s.activeId);

// ---- Messages

let toastId = 0;

export function toast(text: string, options: { detail?: string; bad?: boolean } = {}) {
  const id = ++toastId;
  set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, ...options }] }));
  setTimeout(() => dismiss(id), options.bad ? 9000 : 4000);
}

export const dismiss = (id: number) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

/** Runs an action and shows its error. Resolves to undefined when it failed. */
export async function attempt<T>(action: () => Promise<T>, failed: string): Promise<T | undefined> {
  try {
    return await action();
  } catch (e) {
    toast(failed, { detail: String(e), bad: true });
  }
}

// ---- Loading

export async function loadSetup() {
  set({ setup: await api.setup() });
}

export async function loadLibrary() {
  const [library, profiles] = [await api.library(), await api.profiles()];
  set({ mods: library.mods, profiles: profiles.profiles, activeId: profiles.activeProfileId });
  void checkConflicts();
}

export async function loadFound() {
  try {
    set({ found: await api.findMods() });
  } catch {
    // only an offer, nothing depends on it
  }
}

let conflictRun = 0;

async function checkConflicts() {
  const run = ++conflictRun;
  try {
    const conflicts = await api.findConflicts(get().activeId);
    if (run === conflictRun) set({ conflicts });
  } catch {
    if (run === conflictRun) set({ conflicts: [] });
  }
}

export async function start() {
  try {
    await Promise.all([loadSetup(), loadLibrary()]);
    set({ ready: true, fatal: null });
    void loadFound();
  } catch (e) {
    set({ fatal: String(e) });
  }
}

// ---- Mods

export async function importPaths(paths: string[], moveFromGame = false) {
  if (!paths.length || get().importing) return;
  const profiles = paths.filter((p) => p.toLowerCase().endsWith(".beamlore"));
  const archives = paths.filter((p) => !profiles.includes(p));
  set({ importing: true });
  try {
    for (const path of profiles) await importProfile(path);
    if (!archives.length) return;
    const results = await api.importMods(archives, moveFromGame);
    const added = results.flatMap((r) => (r.libraryMod ? [r.libraryMod] : []));
    const fresh = results.filter((r) => r.libraryMod && !r.duplicate).length;
    if (added.length) await api.setProfileMods(get().activeId, added.map((m) => m.id), "on");
    await loadLibrary();
    void loadFound();
    for (const r of results.filter((r) => r.error)) toast(`${r.file} was not added`, { detail: r.error!, bad: true });
    if (fresh) toast(fresh === 1 ? `${added[0].name} added` : `${count(fresh, "mod")} added`);
    else if (added.length) toast(added.length === 1 ? `${added[0].name} is already in your library` : "These mods are already in your library");
  } catch (e) {
    toast("The mods were not added", { detail: String(e), bad: true });
  } finally {
    set({ importing: false });
  }
}

export async function toggleMods(ids: string[], on: boolean) {
  const { activeId, profiles } = get();
  // Show the switch right away, the backend answers a moment later
  set({
    profiles: profiles.map((p) =>
      p.id !== activeId
        ? p
        : { ...p, mods: [...p.mods.filter((m) => !ids.includes(m.modId)), ...(on ? ids.map((modId) => ({ modId, enabled: true })) : [])] },
    ),
  });
  try {
    await api.setProfileMods(activeId, ids, on ? "on" : "out");
    void checkConflicts();
  } catch (e) {
    toast("The profile was not changed", { detail: String(e), bad: true });
    await loadLibrary().catch(() => {});
  }
}

export async function deleteMods(ids: string[]) {
  await attempt(() => api.deleteMods(ids), "The mod was not deleted");
  await attempt(loadLibrary, "The library could not be read");
}

// ---- Profiles

export async function activate(id: string) {
  if (id === get().activeId) return;
  set({ activeId: id, conflicts: [] });
  await attempt(() => api.setActiveProfile(id), "The profile was not changed");
  void checkConflicts();
}

export async function importProfile(path: string) {
  const profile = await attempt(() => api.importProfile(path), "The profile was not imported");
  if (!profile) return;
  await api.setActiveProfile(profile.id);
  await loadLibrary();
  toast(`${profile.name} imported`);
}

// ---- Game

let giveUp: ReturnType<typeof setTimeout> | undefined;

export async function launch(multiplayer: boolean, server?: Server) {
  if (get().starting || get().game.running) return;
  set({ starting: true, aiming: false, page: "play" });
  const report = await attempt(
    () => api.launch(get().activeId, multiplayer, server && { ip: server.ip, port: server.port, name: server.name }),
    "The game did not start",
  );
  if (!report) return set({ starting: false });
  if (report.firstStart) toast("First start of BeamNG", { detail: "It sets itself up now. Your mods load from the next start on" });
  else if (server && !get().setup?.companion) {
    toast("BeamMP opens without joining", { detail: `Turn on "Beamlore in the game" in the settings, or pick ${server.name} in BeamMP`, bad: true });
  }
  if (!report.firstStart && get().setup?.vr && !get().setup?.companion) {
    toast("Turn on VR in the game", { detail: "Press Ctrl and 0 on the number pad" });
  }
  if (report.missing.length) {
    toast(`Started without ${count(report.missing.length, "missing mod")}`, { detail: report.missing.join(", "), bad: true });
  }
  clearTimeout(giveUp);
  giveUp = setTimeout(() => set({ starting: false }), 90_000);
  void loadLibrary().catch(() => {});
}

export async function setVr(on: boolean) {
  await attempt(async () => (await api.setVr(on), await loadSetup()), "The setting was not changed");
}

export async function join(server: Server) {
  const { game } = get();
  if (!game.running) return launch(true, server);
  const joined = await attempt(() => api.joinRunning({ ip: server.ip, port: server.port, name: server.name }), "Could not join");
  if (joined === undefined) return;
  if (joined === "joining") toast(`Joining ${server.name}`);
  else if (joined === "singlePlayer") toast("Close BeamNG first", { detail: "It runs in single player. Press Join again and it starts with BeamMP", bad: true });
  else toast("Close BeamNG first", { detail: "The running game is not connected to Beamlore, so it has to start again", bad: true });
}

export async function installBeammp() {
  if (get().installingBeammp) return;
  if (!get().setup?.beammpInstallable) return void attempt(() => openUrl("https://beammp.com/"), "The page did not open");
  set({ installingBeammp: true });
  const done = await attempt(async () => (await api.installBeammp(), await loadSetup(), true), "BeamMP was not installed");
  set({ installingBeammp: false });
  if (done) toast("BeamMP is installed", { detail: "It asks you to sign in or play as a guest the first time" });
}

export async function poll() {
  try {
    const game = await api.pollGame();
    const before = get().game;
    set(game.running ? { game, starting: false } : { game });
    // The game may have changed its version or mods while it ran
    if (before.running && !game.running) {
      void loadSetup().catch(() => {});
      void loadFound();
    }
  } catch {
    // next round
  }
}
