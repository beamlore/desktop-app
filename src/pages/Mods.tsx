import { useCallback, useMemo, useState } from "react";
import type { ModType } from "../lib/api";
import { count, size } from "../lib/format";
import { pickMods, REPOSITORY, visit } from "../lib/pick";
import { activeProfile, deleteMods, toggleMods, useStore } from "../lib/store";
import { Button, Confirm, Empty, Filter, SearchField, Select, Text } from "../ui/kit";
import { FoundDialog } from "../ui/FoundDialog";
import { ModTile } from "../ui/ModTile";

type Show = "all" | "on" | "off" | "problems" | ModType;
type Order = "new" | "name" | "size";

const plural = { vehicle: "Vehicles", map: "Maps", ui: "UI apps", sound: "Sounds", unknown: "Other" };

export function Mods() {
  const s = useStore();
  const profile = activeProfile(s)!;
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [order, setOrder] = useState<Order>("new");
  const [picked, setPicked] = useState<string[]>([]);
  const [finding, setFinding] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const on = useMemo(() => new Set(profile.mods.filter((m) => m.enabled).map((m) => m.modId)), [profile]);
  const names = useMemo(() => new Map(s.mods.map((m) => [m.id, m.name])), [s.mods]);
  const clashes = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of s.conflicts) {
      for (const [a, b] of [c.mods, [c.mods[1], c.mods[0]]]) {
        if (!map.has(a)) map.set(a, `Changes the same files as ${names.get(b) ?? "another mod"}`);
      }
    }
    return map;
  }, [s.conflicts, names]);

  const list = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return s.mods
      .filter((m) => {
        const text = `${m.name} ${m.author ?? ""} ${m.fileName}`.toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
        if (show === "all") return true;
        if (show === "on") return on.has(m.id);
        if (show === "off") return !on.has(m.id);
        if (show === "problems") return m.missing || clashes.has(m.id);
        return m.modType === show || (m.modType === "mixed" && (show === "map" || show === "vehicle"));
      })
      .sort((a, b) => (order === "name" ? a.name.localeCompare(b.name) : order === "size" ? b.size - a.size : b.dateAdded - a.dateAdded));
  }, [s.mods, query, show, order, on, clashes]);

  const options = useMemo(() => {
    const total = (test: (m: (typeof s.mods)[number]) => boolean) => s.mods.filter(test).length;
    return [
      { id: "all" as Show, text: "All", count: s.mods.length },
      { id: "on" as Show, text: "On", count: total((m) => on.has(m.id)) },
      { id: "off" as Show, text: "Off", count: total((m) => !on.has(m.id)) },
      ...(["vehicle", "map", "ui", "sound", "unknown"] as const).map((t) => ({
        id: t as Show,
        text: plural[t],
        count: total((m) => m.modType === t || (m.modType === "mixed" && (t === "map" || t === "vehicle"))),
      })),
      { id: "problems" as Show, text: "Problems", count: total((m) => m.missing || clashes.has(m.id)), bad: true },
    ].filter((o) => o.count > 0 || ["all", "on", "off", show].includes(o.id));
  }, [s.mods, on, clashes, show]);
  const chosen = picked.filter((id) => names.has(id));
  const pick = useCallback((id: string, v: boolean) => setPicked((p) => (v ? [...p, id] : p.filter((x) => x !== id))), []);

  return (
    <>
      <h1 className="sr-only">Mods</h1>
      {s.mods.length === 0 ? (
        <Empty title="No mods yet" text="Drop zip files into this window, or get some from the BeamNG repository">
          <Button kind="light" disabled={s.importing} onClick={pickMods}>{s.importing ? "Adding" : "Choose files"}</Button>
          <Button onClick={() => visit(REPOSITORY)}>Browse BeamNG mods</Button>
          {s.found.length > 0 && <Button onClick={() => setFinding(true)}>Look through {s.found.length} found</Button>}
        </Empty>
      ) : (
        <>
          {chosen.length ? (
            <div className="flex min-h-14 shrink-0 items-center gap-2 px-8 pb-3">
              <p className="mr-auto text-lg font-semibold">{count(chosen.length, "mod")} selected</p>
              <Button kind="quiet" onClick={() => setPicked(list.map((m) => m.id))}>Select all</Button>
              <Button onClick={() => toggleMods(chosen, true)}>Switch on</Button>
              <Button onClick={() => toggleMods(chosen, false)}>Switch off</Button>
              <Button kind="danger" onClick={() => setDeleting(true)}>Delete</Button>
              <Button kind="quiet" onClick={() => setPicked([])}>Done</Button>
            </div>
          ) : (
            <div className="flex min-h-14 shrink-0 items-start gap-3 px-8 pb-3">
              <div className="mr-auto min-w-0"><Filter label="Show" value={show} onChange={setShow} options={options} /></div>
              <SearchField value={query} onChange={setQuery} placeholder="Search mods" />
              <Button disabled={s.importing} onClick={pickMods}>{s.importing ? "Adding" : "Add mods"}</Button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-8 pt-1 pb-8">
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(208px,1fr))] gap-x-4 gap-y-5">
              {list.map((m) => (
                <ModTile key={m.id} mod={m} on={on.has(m.id)} clash={on.has(m.id) ? clashes.get(m.id) : undefined} picked={chosen.includes(m.id)} picking={chosen.length > 0} onPick={pick} />
              ))}
            </ul>
            {!list.length && <Empty title="Nothing matches"><Button onClick={() => { setQuery(""); setShow("all"); }}>Show all mods</Button></Empty>}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 text-mist">
              <span>{size(s.mods.reduce((n, m) => n + (m.missing ? 0 : m.size), 0))} in your library</span>
              <Text onClick={() => visit(REPOSITORY)}>Browse BeamNG mods</Text>
              {s.found.length > 0 && <Text tone="strong" onClick={() => setFinding(true)}>{count(s.found.length, "mod")} found on this computer</Text>}
              <div className="ml-auto"><Select label="Sort" value={order} onChange={setOrder} options={[["new", "Newest first"], ["name", "By name"], ["size", "Largest first"]]} /></div>
            </div>
          </div>
        </>
      )}
      {finding && <FoundDialog onClose={() => setFinding(false)} />}
      {deleting && (
        <Confirm
          title={`Delete ${count(chosen.length, "mod")}?`}
          text="The files are removed from your library and from every profile. This cannot be undone."
          action="Delete"
          onClose={() => setDeleting(false)}
          onYes={() => {
            void deleteMods(chosen);
            setPicked([]);
          }}
        />
      )}
    </>
  );
}
