import type { ReactNode } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api } from "../lib/api";
import { checkForUpdate, installUpdate } from "../lib/update";
import { SOURCE, visit } from "../lib/pick";
import { attempt, installBeammp, loadLibrary, loadSetup, toast, useStore } from "../lib/store";
import { Button, Toggle } from "../ui/kit";

function Item({ title, text, children, bad }: { title: string; text: string; children: ReactNode; bad?: boolean }) {
  return (
    <div className="flex min-h-16 items-center gap-2 py-3">
      <div className="mr-auto min-w-0">
        <h3>{title}</h3>
        <p className={`text-sm break-words ${bad ? "text-ember" : "text-mist"}`}>{text}</p>
      </div>
      {children}
    </div>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mb-10 grid max-w-5xl grid-cols-[minmax(7rem,1fr)_4fr]">
    <h2 className="py-3 text-xl">{title}</h2>
    <div>{children}</div>
  </section>
);

export function Settings() {
  const setup = useStore((s) => s.setup)!;
  const running = useStore((s) => s.game.running);
  const update = useStore((s) => s.update);
  const installing = useStore((s) => s.installingBeammp);

  const change = async (action: () => Promise<void>, done?: string) => {
    if (await attempt(async () => (await action(), true), "The setting was not changed")) {
      await attempt(loadSetup, "The settings could not be read");
      if (done) toast(done);
    }
  };
  const pickExe = async (title: string, save: (path: string) => Promise<void>) => {
    const path = await open({ title, filters: [{ name: "Program", extensions: ["exe"] }] });
    if (path) await change(() => save(path), "Saved");
  };

  return (
    <>
      <h1 className="sr-only">Settings</h1>
      <div className="flex-1 overflow-y-auto px-8 pt-4 pb-6">
        <Group title="Game">
          <Item title="BeamNG.drive" text={setup.exe ?? "Not found"} bad={!setup.exe}>
            {setup.exeIsCustom && <Button kind="quiet" onClick={() => change(() => api.setGameExe(null))}>Find automatically</Button>}
            <Button onClick={() => pickExe("Choose BeamNG.drive.x64.exe", api.setGameExe)}>Change</Button>
          </Item>
          <Item title="Mods and saves" text={setup.userFolder ?? "Not found. Start the game once"} bad={!setup.userFolder}>
            {setup.userFolderIsCustom && <Button kind="quiet" onClick={() => change(() => api.setUserFolder(null))}>Find automatically</Button>}
            <Button
              onClick={async () => {
                const path = await open({ directory: true, title: "Choose the BeamNG user folder" });
                if (path) await change(() => api.setUserFolder(path), "Saved");
              }}
            >
              Change
            </Button>
          </Item>
          <Item title="BeamMP" text={setup.beammp ? [setup.beammp, setup.beammpVersion].filter(Boolean).join(", version ") : "Not found. Only needed for multiplayer"}>
            {!setup.beammp && <Button disabled={installing} onClick={installBeammp}>{installing ? "Installing" : "Install"}</Button>}
            <Button kind={setup.beammp ? undefined : "quiet"} onClick={() => pickExe("Choose BeamMP-Launcher.exe", api.setBeammpPath)}>Change</Button>
          </Item>
          <Item
            title="Beamlore in the game"
            text={running ? "Close BeamNG to change this" : "Rewind after a crash, slow motion on impact and your mod cars on F6. Also shows your map and server here"}
          >
            <Toggle on={setup.companion} disabled={running || !setup.userFolder} label="Beamlore in the game" onChange={(on) => change(() => api.setCompanion(on))} />
          </Item>
          {setup.discord !== null && (
            <Item title="Discord" text="Shows your car, map, server and crashes on your profile while you play">
              <Toggle on={setup.discord} label="Show on Discord" onChange={(on) => change(() => api.setDiscord(on))} />
            </Item>
          )}
        </Group>
        <Group title="Folders">
          <Item title="Mod library" text="Every mod you added. Zip files you put here show up by themselves">
            <Button onClick={async () => { await attempt(() => api.openPlace("library"), "The folder did not open"); }}>Open</Button>
            <Button kind="quiet" onClick={async () => { await attempt(loadLibrary, "The library could not be read"); toast("Library is up to date"); }}>Check again</Button>
          </Item>
          <Item title="Game mods" text="Where BeamNG loads mods from">
            <Button disabled={!setup.userFolder} onClick={() => attempt(() => api.openPlace("mods"), "The folder did not open")}>Open</Button>
          </Item>
        </Group>
        <Group title="About">
          <Item title={`Beamlore ${__APP_VERSION__}`} text={update ? (update.ready ? `Version ${update.version} is ready` : `Downloading version ${update.version}`) : "Not affiliated with BeamNG or BeamMP"}>
            <Button kind="quiet" onClick={() => visit(`${SOURCE}/issues/new`)}>Report a problem</Button>
            <Button kind="quiet" onClick={() => visit(SOURCE)}>Source code</Button>
            {update?.ready ? (
              <Button disabled={running} onClick={installUpdate}>Restart to update</Button>
            ) : (
              <Button disabled={running || !!update} onClick={() => checkForUpdate(true)}>Check for updates</Button>
            )}
          </Item>
        </Group>
      </div>
    </>
  );
}
