import { open } from "@tauri-apps/plugin-dialog";
import { ChevronUp, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { count } from "../lib/format";
import { activate, activeProfile, attempt, launch, loadSetup, setVr, useStore } from "../lib/store";
import { Button, Menu, Toggle } from "./kit";

/** Always at the bottom: what will load, and the button that starts it */
export function LaunchBar() {
  const s = useStore();
  const profile = activeProfile(s)!;
  const { running, status } = s.game;
  const usable = profile.mods.filter((m) => m.enabled && s.mods.some((x) => x.id === m.modId && !x.missing)).length;
  const found = !!s.setup?.exe;

  const chooseGame = async () => {
    const path = await open({ title: "Choose BeamNG.drive.x64.exe", filters: [{ name: "BeamNG.drive", extensions: ["exe"] }] });
    if (!path) return;
    await attempt(() => api.setGameExe(path), "This is not the game");
    await attempt(loadSetup, "The settings could not be read");
  };

  // The play page already says how many mods are on
  let line = s.page === "play" ? (s.setup?.version ? `BeamNG ${s.setup.version}` : "") : usable ? `${count(usable, "mod")} will load` : "Starts without mods";
  if (!found) line = "BeamNG.drive was not found in your Steam libraries";
  if (s.starting) line = "Starting BeamNG";
  if (running) {
    const online = status?.multiplayer;
    const drive = status?.drive?.session;
    const place = status?.level?.isLoaded ? status.level.name : null;
    line = online?.isOnline
      ? [online.serverName, online.players != null && `${online.players} of ${online.maxPlayers ?? "?"} players`, online.ping != null && `${online.ping} ms`].filter(Boolean).join(", ")
      : online?.isConnecting
        ? "Connecting to the server"
        : place
          ? [
              [status?.vehicle?.name, place].filter(Boolean).join(" on "),
              drive && drive.distance >= 1000 && `${Math.round(drive.distance / 1000)} km driven`,
              !!drive?.crashes && count(drive.crashes, "crash", "crashes"),
            ].filter(Boolean).join(", ")
          : `Playing with ${count(usable, "mod")}`;
  }

  return (
    <footer className="relative z-20 flex h-[72px] shrink-0 items-center bg-panel pl-8">
      <div className="mr-auto flex min-w-0 items-baseline gap-4">
        {s.page !== "play" &&
          (s.profiles.length > 1 && !running && !s.starting ? (
            <Menu
              label="Switch profile"
              className="min-w-0 text-xl font-semibold"
              items={s.profiles.map((p) => ({ text: p.name, checked: p.id === s.activeId, onSelect: () => void activate(p.id) }))}
            >
              <span className="truncate">{profile.name}</span>
              <ChevronUp size={18} className="shrink-0 text-mist" />
            </Menu>
          ) : (
            <span className="truncate text-xl font-semibold">{profile.name}</span>
          ))}
        <p role="status" className={running ? "truncate text-xenon" : "truncate text-mist"}>{line}</p>
      </div>
      {found && s.setup?.vr != null && !running && !s.starting && (
        <div className="ml-4 flex shrink-0 items-center gap-1">
          <span aria-hidden className={s.setup.vr ? "font-semibold text-ice" : "font-semibold text-mist"}>VR</span>
          <Toggle on={s.setup.vr} label="Start in VR" onChange={(on) => void setVr(on)} />
        </div>
      )}
      {found && s.setup?.beammp && !running && !s.starting && (
        <Button kind="quiet" big className="mx-2 hover:bg-transparent" onClick={() => launch(true)}>Launch BeamMP</Button>
      )}
      <button
        type="button"
        disabled={running || s.starting}
        onClick={() => (found ? launch(false) : chooseGame())}
        onPointerEnter={() => useStore.setState({ aiming: true })}
        onPointerLeave={() => useStore.setState({ aiming: false })}
        className="launch flex h-full min-w-64 shrink-0 items-center justify-center gap-2.5 bg-xenon pr-8 pl-12 text-xl font-bold whitespace-nowrap text-night transition-colors duration-150 hover:bg-[#7cbcff] active:bg-ice disabled:bg-raised disabled:text-mist"
      >
        {s.starting && <Loader2 size={20} className="animate-spin" />}
        {running ? "BeamNG is running" : s.starting ? "Starting" : found ? "Launch BeamNG" : "Choose the game"}
      </button>
    </footer>
  );
}
