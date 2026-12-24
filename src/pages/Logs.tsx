import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, FolderOpen, RotateCw, Trash2 } from "lucide-react";
import clsx from "clsx";
import { api, type LogEntry } from "../lib/api";
import { attempt, toast, useStore } from "../lib/store";
import { Button, Empty, Filter, IconButton, SearchField } from "../ui/kit";

type Source = "game" | "app";
const MAX = 600;

export function Logs() {
  const running = useStore((s) => s.game.running);
  const [source, setSource] = useState<Source>("game");
  const [level, setLevel] = useState<"all" | "problems" | "error">("all");
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<LogEntry[] | null>(null);

  const load = useCallback(async () => {
    setEntries((await attempt(source === "game" ? api.gameLog : api.appLog, "The log could not be read")) ?? []);
  }, [source]);

  useEffect(() => {
    void load();
    if (source !== "game" || !running) return;
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [load, running, source]);

  const shown = useMemo(() => {
    const q = query.toLowerCase();
    return (entries ?? []).filter(
      (e) => (level === "all" || e.level === "error" || (level === "problems" && e.level === "warning")) && (!q || `${e.message} ${e.details ?? ""}`.toLowerCase().includes(q)),
    );
  }, [entries, level, query]);

  const time = (t: number) => (source === "app" ? new Date(t * 1000).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : `${t.toFixed(1)} s`);

  const copy = async () => {
    const text = shown.map((e) => `${time(e.timestamp)}  ${e.level.toUpperCase()}  ${e.message}${e.details ? `\n${e.details}` : ""}`).join("\n");
    if (await attempt(async () => (await navigator.clipboard.writeText(text), true), "The log was not copied")) toast("Log copied");
  };

  return (
    <>
      <h1 className="sr-only">Log</h1>
      <div className="flex shrink-0 items-center gap-1 px-8 pb-3">
        <div role="group" aria-label="Log of" className="mr-auto flex gap-5">
          {(["game", "app"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={source === s} onClick={() => source !== s && (setEntries(null), setSource(s))}
              className={clsx("press rounded-sm text-3xl font-semibold", source === s ? "text-ice" : "text-mist hover:text-ice")}>
              {s === "game" ? "BeamNG" : "Beamlore"}
            </button>
          ))}
        </div>
        <IconButton label="Refresh" onClick={load}><RotateCw size={18} /></IconButton>
        <IconButton label="Copy" disabled={!shown.length} onClick={copy}><Copy size={18} /></IconButton>
        {source === "game" ? (
          <IconButton label="Show file" onClick={() => attempt(api.revealGameLog, "The file did not open")}><FolderOpen size={18} /></IconButton>
        ) : (
          <IconButton label="Clear" disabled={!entries?.length} onClick={async () => { await attempt(api.clearAppLog, "The log was not cleared"); await load(); }}><Trash2 size={18} /></IconButton>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4 px-8 pb-3">
        <Filter label="Show" value={level} onChange={setLevel} options={[{ id: "all", text: "Everything" }, { id: "problems", text: "Warnings and errors" }, { id: "error", text: "Only errors" }]} />
        <SearchField value={query} onChange={setQuery} placeholder="Search log" />
      </div>
      {!entries ? null : shown.length ? (
        <ul className="flex-1 overflow-y-auto px-8 pb-6 text-sm select-text">
          {shown.slice(0, MAX).map((e, i) => (
            <li key={i} className="flex gap-4 py-1.5">
              <span className="w-24 shrink-0 text-mist">{time(e.timestamp)}</span>
              <div className={clsx("min-w-0 flex-1 break-words", e.level === "error" && "text-ember", e.level === "warning" && "font-semibold", e.level === "debug" && "text-mist")}>
                {e.message}
                {e.details && <pre className="mt-1 font-sans whitespace-pre-wrap text-mist">{e.details.trim()}</pre>}
              </div>
            </li>
          ))}
          {shown.length > MAX && <li className="py-4 text-mist">Search to narrow down {(shown.length - MAX).toLocaleString("en")} older lines</li>}
        </ul>
      ) : (
        <Empty
          title={entries.length ? "Nothing matches" : "The log is empty"}
          text={entries.length ? undefined : source === "game" ? "It fills when you play" : "Beamlore writes here what it does with your mods"}
        >
          {entries.length > 0 && <Button onClick={() => { setQuery(""); setLevel("all"); }}>Show everything</Button>}
        </Empty>
      )}
    </>
  );
}
