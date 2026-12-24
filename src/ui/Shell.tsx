import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { Minus, Square, X } from "lucide-react";
import clsx from "clsx";
import logo from "../assets/logo.svg";
import { dismiss, go, importPaths, loadFound, loadLibrary, poll, useStore, type Page } from "../lib/store";
import { pickMods } from "../lib/pick";
import { checkForUpdate, installUpdate } from "../lib/update";
import { Text } from "./kit";
import { LaunchBar } from "./LaunchBar";

const pages: { id: Page; name: string }[] = [
  { id: "play", name: "Play" },
  { id: "mods", name: "Mods" },
  { id: "servers", name: "Servers" },
  { id: "logs", name: "Log" },
  { id: "settings", name: "Settings" },
];

export function Shell({ children }: { children: ReactNode }) {
  const { page, ready, update, game, starting } = useStore();
  const dropping = useDrop(ready);
  useShortcuts(ready);
  usePolling(ready);
  useUpdates(ready);

  return (
    <div className="flex h-svh flex-col">
      <header data-tauri-drag-region className="relative z-20 flex h-16 shrink-0 items-center pl-8">
        <img src={logo} alt="Beamlore" className="pointer-events-none mr-10 w-32" />
        <nav className="flex gap-6">
          {ready &&
            pages.map(({ id, name }, i) => (
              <button
                key={id}
                type="button"
                title={`Ctrl ${i + 1}`}
                aria-current={page === id ? "page" : undefined}
                onClick={() => go(id)}
                className={clsx("press h-10 rounded-sm text-base font-semibold", page === id ? "text-ice" : "text-mist hover:text-ice")}
              >
                {name}
              </button>
            ))}
        </nav>
        {update?.ready && !game.running && !starting && (
          <Text tone="strong" className="fade mr-4 ml-auto font-semibold" title={`Beamlore ${update.version} is ready`} onClick={installUpdate}>Restart to update</Text>
        )}
        <div className={clsx("flex self-start", !(update?.ready && !game.running && !starting) && "ml-auto")}>
          <WindowButton label="Minimize" onClick={() => getCurrentWindow().minimize()}><Minus size={17} /></WindowButton>
          <WindowButton label="Maximize" onClick={() => getCurrentWindow().toggleMaximize()}><Square size={13} /></WindowButton>
          <WindowButton label="Close" onClick={() => getCurrentWindow().close()} close><X size={18} /></WindowButton>
        </div>
      </header>
      <main className={clsx("flex min-h-0 flex-1 flex-col", page === "play" && "-mt-16")}>{children}</main>
      {ready && <LaunchBar />}
      {dropping && (
        <div className="fade pointer-events-none fixed inset-0 z-40 grid place-content-center bg-deep text-center">
          <p className="text-5xl font-semibold">Drop to add</p>
          <p className="mt-2 text-lg">Mods as zip, or a Beamlore profile</p>
        </div>
      )}
      <Toasts />
    </div>
  );
}

function WindowButton({ label, close, ...rest }: { label: string; close?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      className={clsx("grid h-9 w-12 place-items-center text-mist transition-colors duration-100 hover:text-ice", close ? "hover:bg-ember hover:text-night" : "hover:bg-raised")}
      {...rest}
    />
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div aria-live="polite" className="fixed right-6 bottom-24 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} role={t.bad ? "alert" : undefined} className="rise flex items-start gap-2 rounded-md bg-raised py-3 pr-2 pl-4 shadow-[0_16px_48px_#020409cc]">
          <div className="min-w-0 flex-1 self-center">
            <p className={clsx("font-semibold break-words", t.bad && "text-ember")}>{t.text}</p>
            {t.detail && <p className="text-sm break-words text-mist select-text">{t.detail}</p>}
          </div>
          <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="press grid size-8 shrink-0 place-items-center rounded-sm text-mist hover:text-ice">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

function useDrop(ready: boolean) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const stop = getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (payload.type === "enter") setOver(payload.paths.length > 0);
      if (payload.type === "leave") setOver(false);
      if (payload.type === "drop") {
        setOver(false);
        void importPaths(payload.paths);
      }
    });
    return () => void stop.then((f) => f());
  }, [ready]);
  return over;
}

function useShortcuts(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const press = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector("dialog[open]")) return;
      const target = pages[Number(e.key) - 1];
      if (target) go(target.id);
      else if (e.key === "f") document.querySelector<HTMLInputElement>("[data-search]")?.focus();
      else if (e.key === "o") void pickMods();
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [ready]);
}

function useUpdates(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    void checkForUpdate();
    const timer = setInterval(checkForUpdate, 4 * 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, [ready]);
}

function usePolling(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    void poll();
    const timer = setInterval(() => !document.hidden && void poll(), 3000);
    // Files may have changed while another window was in front
    const back = () => {
      void loadLibrary().catch(() => {});
      void loadFound();
    };
    addEventListener("focus", back);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", back);
    };
  }, [ready]);
}
