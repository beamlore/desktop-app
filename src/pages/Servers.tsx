import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Lock, RotateCw, Star } from "lucide-react";
import clsx from "clsx";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, type Server } from "../lib/api";
import { count, size } from "../lib/format";
import { installBeammp, join, useStore } from "../lib/store";
import { Button, Empty, Filter, IconButton, SearchField } from "../ui/kit";

const ROW = 48;
const key = (s: Server) => `${s.ip}:${s.port}`;

const useServers = create<{ list: Server[] | null; error: string | null; loading: boolean; at: number }>(() => ({ list: null, error: null, loading: false, at: 0 }));

// Same storage as before, older entries hold only the address without the port
const useFavourites = create<{ favorites: string[] }>()(persist(() => ({ favorites: [] as string[] }), { name: "beammp-storage" }));
const isFavourite = (s: Server, list: string[]) => list.includes(key(s)) || list.includes(s.ip);

const star = (s: Server) =>
  useFavourites.setState(({ favorites }) => ({
    favorites: isFavourite(s, favorites) ? favorites.filter((f) => f !== key(s) && f !== s.ip) : [...favorites, key(s)],
  }));

async function load() {
  if (useServers.getState().loading) return;
  useServers.setState({ loading: true, error: null });
  try {
    useServers.setState({ list: await api.servers(), at: Date.now() });
  } catch (e) {
    useServers.setState({ error: String(e) });
  } finally {
    useServers.setState({ loading: false });
  }
}

type Show = "open" | "all" | "favourites" | "official" | "vanilla";

export function Servers() {
  const { list, error, loading } = useServers();
  const { favorites } = useFavourites();
  const beammp = useStore((s) => s.setup?.beammp);
  const busy = useStore((s) => s.starting);
  const installing = useStore((s) => s.installingBeammp);
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("open");
  const [selected, setSelected] = useState<Server | null>(null);
  const words = useDeferredValue(query);

  useEffect(() => {
    if (Date.now() - useServers.getState().at > 60_000) void load();
  }, []);

  const shown = useMemo(() => {
    const parts = words.toLowerCase().split(/\s+/).filter(Boolean);
    return (list ?? []).filter((s) => {
      if (parts.length) {
        const text = `${s.name} ${s.map} ${s.owner} ${s.tags} ${s.location}`.toLowerCase();
        if (!parts.every((w) => text.includes(w))) return false;
      }
      if (show === "favourites") return isFavourite(s, favorites);
      if (show === "official") return s.official;
      if (show === "vanilla") return s.mods === 0 && s.players > 0;
      if (show === "open") return parts.length > 0 || (s.players > 0 && s.players < s.maxPlayers && !s.password);
      return true;
    });
  }, [list, words, show, favorites]);

  const current = selected ?? shown[0];

  return (
    <>
      <h1 className="sr-only">Servers</h1>
      <div className="flex min-h-14 shrink-0 items-start gap-2 px-8 pb-3">
        <div className="mr-auto min-w-0">
          <Filter
            label="Show"
            value={show}
            onChange={(v) => { setShow(v); setSelected(null); }}
            options={[{ id: "open", text: "With players" }, { id: "favourites", text: "Favourites" }, { id: "official", text: "Official" }, { id: "vanilla", text: "Without mods" }, { id: "all", text: "All" }].map((o) => ({ ...o, id: o.id as Show, count: show === o.id && list ? shown.length : undefined }))}
          />
        </div>
        <SearchField value={query} onChange={(v) => { setQuery(v); setSelected(null); }} placeholder="Name, map, country" />
        <IconButton label="Refresh" disabled={loading} onClick={load}>
          <RotateCw size={18} className={clsx(loading && "animate-spin")} />
        </IconButton>
      </div>
      {!list ? (
        error ? (
          <Empty title="No connection to BeamMP" text={error}><Button onClick={load}>Try again</Button></Empty>
        ) : (
          <Empty title="Asking BeamMP for servers" />
        )
      ) : !current ? (
        <Empty title={show === "favourites" && !words ? "No favourites yet" : "No server matches"} text={show === "favourites" && !words ? "Mark a server as favourite to find it here" : undefined} />
      ) : (
        <div className="flex min-h-0 flex-1">
          <List items={shown} favorites={favorites} current={current} onOpen={setSelected} key={`${show}${words}`} />
          <section aria-label="Server" className="flex w-[36%] max-w-md shrink-0 flex-col pr-8 pb-6 pl-6">
            <h2 className="text-2xl leading-tight break-words select-text">{current.name}</h2>
            <p className="mt-2 text-lg text-[#c0cfe4]">{current.map}</p>
            <div className="mt-5 flex items-center gap-2">
              {beammp ? <Button big kind="light" disabled={busy} className="min-w-32" onClick={() => void join(current)}>Join</Button> : <Button big disabled={installing} onClick={installBeammp}>{installing ? "Installing BeamMP" : "Install BeamMP to join"}</Button>}
              <IconButton label={isFavourite(current, favorites) ? "Remove favourite" : "Favourite"} aria-pressed={isFavourite(current, favorites)} onClick={() => star(current)} className={clsx("size-12", isFavourite(current, favorites) && "text-xenon")}>
                <Star size={20} fill={isFavourite(current, favorites) ? "currentColor" : "none"} />
              </IconButton>
            </div>
            <div className="mt-5 min-h-0 flex-1 space-y-4 overflow-y-auto pr-2 break-words select-text">
              <p>
                {current.players} of {current.maxPlayers} players
                <br />
                {current.mods ? `${count(current.mods, "mod")} to download, ${size(current.modsSize)}` : "No extra mods"}
                {current.password && <><br />Needs a password</>}
              </p>
              {current.description && <p className="whitespace-pre-line text-mist">{current.description}</p>}
              {current.playerNames.length > 0 && <p className="text-mist"><span className="text-ice">Playing now </span>{current.playerNames.join(", ")}</p>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

/** Draws only the rows in view, the list has thousands of servers. */
function List({ items, favorites, current, onOpen }: { items: Server[]; favorites: string[]; current: Server; onOpen: (s: Server) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 800 });
  useEffect(() => {
    const el = box.current!;
    const measure = () => setView({ top: el.scrollTop, height: el.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const first = Math.max(0, Math.floor(view.top / ROW) - 4);
  const last = Math.min(items.length, Math.ceil((view.top + view.height) / ROW) + 4);

  return (
    <div ref={box} className="flex-1 overflow-y-auto pl-8" onScroll={(e) => setView({ top: e.currentTarget.scrollTop, height: e.currentTarget.clientHeight })}>
      <ul className="relative" style={{ height: items.length * ROW }}>
        {items.slice(first, last).map((s, i) => {
          const active = key(s) === key(current);
          return (
            <li key={key(s)} className="absolute inset-x-0" style={{ height: ROW, top: (first + i) * ROW }}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onOpen(s)}
                onDoubleClick={() => useStore.getState().setup?.beammp && void join(s)}
                className={clsx("flex size-full items-center gap-4 rounded-md pr-3 text-left outline-offset-[-2px]", active ? "text-ice" : "text-mist hover:text-ice")}
              >
                <span className={clsx("w-16 shrink-0 text-right text-lg font-semibold", s.players >= s.maxPlayers ? "text-ember" : active ? "text-xenon" : s.players > 0 && "text-ice")}>
                  {s.players}<span className="text-sm font-medium text-mist"> / {s.maxPlayers}</span>
                </span>
                <span className={clsx("min-w-0 flex-1 truncate", active ? "font-semibold" : "text-[#c0cfe4]")}>{s.name}</span>
                {isFavourite(s, favorites) && <Star size={14} fill="currentColor" className="shrink-0 text-xenon" aria-label="Favourite" />}
                {s.password && <Lock size={14} className="shrink-0" aria-label="Password" />}
                <span className="hidden w-36 shrink-0 truncate min-[980px]:block">{s.map}</span>
                <span className="w-7 shrink-0">{s.location}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
