import { useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Copy, Pencil, Trash2, Upload } from "lucide-react";
import { api, type Profile } from "../lib/api";
import { ago, count } from "../lib/format";
import { pickMods, REPOSITORY, visit } from "../lib/pick";
import { activate, attempt, go, importProfile, loadLibrary, toast, useStore } from "../lib/store";
import { Car } from "../ui/Car";
import { Confirm, Menu, NameDialog, Text } from "../ui/kit";

const filters = [{ name: "Beamlore profile", extensions: ["beamlore"] }];

export function Play() {
  const s = useStore();
  const [dialog, setDialog] = useState<{ kind: "new" } | { kind: "rename" | "copy" | "delete"; profile: Profile } | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const busy = s.starting || s.game.running;

  const run = async (action: () => Promise<unknown>, failed: string) => {
    await attempt(action, failed);
    await attempt(loadLibrary, "The profiles could not be read");
  };
  const exportTo = async (p: Profile) => {
    const path = await save({ title: `Export ${p.name}`, defaultPath: `${p.name.replace(/[<>:"/\\|?*]/g, "")}.beamlore`, filters });
    if (!path) return;
    setExporting(p.id);
    const done = await attempt(async () => (await api.exportProfile(p.id, path), true), "The profile was not exported");
    setExporting(null);
    if (done) toast(`${p.name} exported`, { detail: "The file contains the mods too" });
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <Car light={busy ? "on" : s.aiming ? "hint" : "off"} />
      <h1 className="sr-only">Play</h1>
      <div className="pointer-events-none relative flex min-h-0 flex-1 flex-col justify-center pt-20 pb-6 pl-8">
        <ul className="pointer-events-auto max-h-full w-[42%] max-w-xl overflow-y-auto pl-1 [scrollbar-width:none]">
          {s.profiles.map((p) => {
            const active = p.id === s.activeId;
            const inside = p.mods.filter((m) => m.enabled);
            const missing = inside.filter((m) => !s.mods.some((x) => x.id === m.modId && !x.missing)).length;
            const problems = active ? [missing && `${count(missing, "file")} missing`, s.conflicts.length && `${count(s.conflicts.length, "conflict")} between mods`].filter(Boolean).join(", ") : "";
            return (
              <li key={p.id} className="group">
                <div className="flex items-center">
                  <button
                    type="button"
                    aria-pressed={active}
                    disabled={busy && !active}
                    onClick={() => activate(p.id)}
                    className={active ? "rounded-sm py-1 text-left text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[1.08] font-bold break-words [font-stretch:108%]" : "press rounded-sm py-1.5 text-left text-2xl font-semibold break-words text-mist hover:text-ice disabled:opacity-45"}
                  >
                    {p.name}
                  </button>
                  <Menu
                    label={`More for ${p.name}`}
                    className={active ? "ml-1" : "ml-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"}
                    items={[
                      { text: "Rename", icon: <Pencil size={17} />, onSelect: () => setDialog({ kind: "rename", profile: p }) },
                      { text: "Duplicate", icon: <Copy size={17} />, onSelect: () => setDialog({ kind: "copy", profile: p }) },
                      { text: "Export with mods", icon: <Upload size={17} />, onSelect: () => void exportTo(p) },
                      ...(s.profiles.length > 1 && !busy ? [{ text: "Delete", icon: <Trash2 size={17} />, danger: true, onSelect: () => setDialog({ kind: "delete", profile: p }) }] : []),
                    ]}
                  />
                </div>
                {active && (
                  <div className="mb-4 text-lg">
                    {s.mods.length ? (
                      <Text tone="soft" onClick={() => go("mods")}>
                        {exporting === p.id ? "Exporting" : [inside.length ? count(inside.length, "mod") : "No mods yet", p.lastPlayed && `played ${ago(p.lastPlayed)}`].filter(Boolean).join(", ")}
                      </Text>
                    ) : (
                      <>
                        <p className="text-[#c0cfe4]">Drop mod zips anywhere in this window</p>
                        <div className="mt-2 flex gap-5 text-base">
                          <Text tone="strong" className="font-semibold" onClick={pickMods}>Choose files</Text>
                          <Text onClick={() => visit(REPOSITORY)}>Browse BeamNG mods</Text>
                        </div>
                      </>
                    )}
                    {problems && <br />}
                    {problems && <Text tone="bad" className="text-base" onClick={() => go("mods")}>{problems}</Text>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {!busy && (
          <div className="pointer-events-auto mt-4 flex shrink-0 gap-6 pl-1">
            <Text onClick={() => setDialog({ kind: "new" })}>New profile</Text>
            <Text
              onClick={async () => {
                const path = await open({ title: "Import a profile", filters });
                if (path) await attempt(() => importProfile(path), "The profile was not imported");
              }}
            >
              Import profile
            </Text>
          </div>
        )}
      </div>

      {dialog?.kind === "new" && (
        <NameDialog title="New profile" action="Create" onClose={() => setDialog(null)}
          onSave={(name) => run(async () => api.setActiveProfile((await api.createProfile(name)).id), "The profile was not created")} />
      )}
      {dialog?.kind === "copy" && (
        <NameDialog title="Duplicate profile" start={`${dialog.profile.name} copy`} action="Duplicate" onClose={() => setDialog(null)}
          onSave={(name) => run(() => api.createProfile(name, dialog.profile.id), "The profile was not duplicated")} />
      )}
      {dialog?.kind === "rename" && (
        <NameDialog title="Rename profile" start={dialog.profile.name} action="Rename" onClose={() => setDialog(null)}
          onSave={(name) => run(() => api.renameProfile(dialog.profile.id, name), "The profile was not renamed")} />
      )}
      {dialog?.kind === "delete" && (
        <Confirm title={`Delete ${dialog.profile.name}?`} text="The mods stay in your library." action="Delete" onClose={() => setDialog(null)}
          onYes={() => run(() => api.deleteProfile(dialog.profile.id), "The profile was not deleted")} />
      )}
    </div>
  );
}
