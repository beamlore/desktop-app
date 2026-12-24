import { check, type Update } from "@tauri-apps/plugin-updater";
import { attempt, toast, useStore } from "./store";

let waiting: Update | null = null;
let checking = false;

/** Looks for a newer version and downloads it in the background. Never while the game runs. */
export async function checkForUpdate(asked?: unknown) {
  const manual = asked === true;
  const { game, starting } = useStore.getState();
  if (import.meta.env.DEV || checking || waiting || game.running || starting) return;
  checking = true;
  try {
    const update = await check({ timeout: 20_000 });
    if (!update) {
      if (manual) toast("Beamlore is up to date");
      return;
    }
    useStore.setState({ update: { version: update.version, ready: false } });
    await update.download();
    waiting = update;
    useStore.setState({ update: { version: update.version, ready: true } });
  } catch (e) {
    useStore.setState({ update: null });
    // Without a connection the next round tries again
    if (manual) toast("The update check did not work", { detail: String(e), bad: true });
  } finally {
    checking = false;
  }
}

/** On Windows this closes the app, runs the installer and opens the new version. */
export async function installUpdate() {
  const update = waiting;
  if (!update) return;
  if (await attempt(async () => (await update.install(), true), "The update was not installed")) {
    waiting = null;
    useStore.setState({ update: null });
    toast("Update installed", { detail: "It is used the next time you open Beamlore" });
  }
}
