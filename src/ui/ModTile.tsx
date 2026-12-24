import { memo, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Check, FolderOpen, Pencil, Trash2 } from "lucide-react";
import clsx from "clsx";
import { api, type Mod } from "../lib/api";
import { size } from "../lib/format";
import { attempt, deleteMods, loadLibrary, toggleMods, useStore } from "../lib/store";
import { Art } from "./Art";
import { Confirm, Menu, NameDialog } from "./kit";

interface Props {
  mod: Mod;
  on: boolean;
  clash?: string;
  picked: boolean;
  /** While mods are being selected, a click selects instead of switching */
  picking: boolean;
  onPick: (id: string, picked: boolean) => void;
}

/** The picture is the switch: lit means the mod loads */
export const ModTile = memo(function ModTile({ mod, on, clash, picked, picking, onPick }: Props) {
  const dir = useStore((s) => s.setup?.thumbs);
  const [broken, setBroken] = useState(false);
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const lit = on && !mod.missing;
  const info = [mod.author, mod.version, size(mod.size)].filter(Boolean).join(", ");
  return (
    <li className="group relative min-w-0 [contain-intrinsic-height:210px] [content-visibility:auto]">
      <button
        type="button"
        role={picking ? "checkbox" : "switch"}
        aria-checked={picking ? picked : lit}
        aria-label={picking ? `Select ${mod.name}` : `Use ${mod.name}`}
        disabled={mod.missing && !picking}
        onClick={() => (picking ? onPick(mod.id, !picked) : void toggleMods([mod.id], !on))}
        className={clsx("tile relative block aspect-video w-full overflow-hidden rounded-md bg-panel", picked && "outline-3 -outline-offset-3 outline-ice")}
      >
        <span className={clsx("block size-full transition-[opacity,filter] duration-200", lit ? "" : "opacity-35 grayscale group-hover:opacity-60")}>
          {mod.thumb && dir && !broken ? (
            <img src={convertFileSrc(`${dir}/${mod.thumb}`)} alt="" loading="lazy" onError={() => setBroken(true)} className="size-full object-cover" />
          ) : (
            <Art type={mod.modType} seed={mod.id + mod.name} />
          )}
        </span>
      </button>
      {!picking && (
        <button
          type="button"
          role="checkbox"
          aria-checked={false}
          aria-label={`Select ${mod.name}`}
          onClick={() => onPick(mod.id, true)}
          className="absolute top-0 left-0 grid size-11 place-items-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <span className="size-5 rounded-sm bg-night/70 ring-2 ring-ice" />
        </button>
      )}
      {picked && <span className="pointer-events-none absolute top-3 left-3 grid size-5 place-items-center rounded-sm bg-ice text-night"><Check size={15} strokeWidth={3} /></span>}
      <div className="flex items-start gap-2 pt-1.5">
        <div className="min-w-0 flex-1">
          <p title={mod.name} className={clsx("truncate font-semibold", !lit && "text-mist")}>{mod.name}</p>
          <p title={clash} className={clsx("truncate text-sm", mod.missing || clash ? "text-ember" : "text-mist")}>{mod.missing ? "File was deleted" : (clash ?? info)}</p>
        </div>
        {!mod.missing && <span aria-hidden className={clsx("text-sm font-semibold group-focus-within:hidden group-hover:hidden", lit ? "text-xenon" : "text-mist")}>{lit ? "On" : "Off"}</span>}
        <div className={clsx("-mt-1.5 -mr-2", !mod.missing && "hidden group-focus-within:block group-hover:block has-aria-expanded:block")}>
          <Menu
            label={`More for ${mod.name}`}
            items={[
              { text: "Rename", icon: <Pencil size={17} />, onSelect: () => setDialog("rename") },
              ...(mod.missing ? [] : [{ text: "Show in folder", icon: <FolderOpen size={17} />, onSelect: () => void attempt(() => api.revealMod(mod.id), "The folder did not open") }]),
              { text: mod.missing ? "Remove from library" : "Delete", icon: <Trash2 size={17} />, danger: true, onSelect: () => (mod.missing ? void deleteMods([mod.id]) : setDialog("delete")) },
            ]}
          />
        </div>
      </div>
      {dialog === "rename" && (
        <NameDialog
          title="Rename mod"
          start={mod.name}
          action="Rename"
          onClose={() => setDialog(null)}
          onSave={async (name) => {
            await attempt(() => api.renameMod(mod.id, name), "The mod was not renamed");
            await attempt(loadLibrary, "The library could not be read");
          }}
        />
      )}
      {dialog === "delete" && (
        <Confirm
          title={`Delete ${mod.name}?`}
          text="The file is removed from your library and from every profile. This cannot be undone."
          action="Delete"
          onClose={() => setDialog(null)}
          onYes={() => deleteMods([mod.id])}
        />
      )}
    </li>
  );
});
