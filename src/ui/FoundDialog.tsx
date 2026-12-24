import { useState } from "react";
import { size, count, typeName } from "../lib/format";
import { importPaths, useStore } from "../lib/store";
import { Button, Checkbox, Dialog, DialogButtons } from "./kit";

/** Mods in the Downloads folder and loose ones in the game folder. */
export function FoundDialog({ onClose }: { onClose: () => void }) {
  const found = useStore((s) => s.found);
  const [off, setOff] = useState<string[]>([]);
  const chosen = found.filter((f) => !off.includes(f.path));
  const groups = [
    { title: "Downloads", text: "Copied into your library", mods: found.filter((f) => f.origin === "downloads") },
    { title: "Game folder", text: "Moved into your library. Until then the game loads them in every profile", mods: found.filter((f) => f.origin === "game") },
  ].filter((g) => g.mods.length);

  return (
    <Dialog title="Mods found on this computer" onClose={onClose} wide>
      <div className="-mx-2 flex-1 overflow-y-auto px-2">
        {groups.map((g) => (
          <section key={g.title} className="mb-5">
            <h3>{g.title}</h3>
            <p className="mb-2 text-sm text-mist">{g.text}</p>
            <ul>
              {g.mods.map((m) => (
                <li key={m.path} className="flex h-12 items-center gap-2">
                  <Checkbox
                    label={m.name}
                    on={!off.includes(m.path)}
                    onChange={(on) => setOff(on ? off.filter((p) => p !== m.path) : [...off, m.path])}
                  />
                  <span className="min-w-0 flex-1 truncate" title={m.path}>{m.name}</span>
                  <span className="text-mist">{typeName[m.modType]}</span>
                  <span className="w-20 text-right text-mist">{size(m.size)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <DialogButtons>
        <Button onClick={onClose}>Not now</Button>
        <Button
          kind="primary"
          disabled={!chosen.length}
          onClick={() => {
            onClose();
            void importPaths(chosen.map((c) => c.path), true);
          }}
        >
          Add {count(chosen.length, "mod")}
        </Button>
      </DialogButtons>
    </Dialog>
  );
}
