import { Package } from "lucide-react";
import { ModListItem } from "./ModListItem";
import { useMods } from "@/hooks";
import { useUIStore } from "@/stores";

export function ModList() {
  const { mods, isLoading, toggleMod, isModUpdating, totalCount } = useMods();
  const { openDeleteConfirm } = useUIStore();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex items-center gap-2.5 text-text-tertiary">
          <div className="w-4 h-4 border-2 border-bg-muted border-t-text-tertiary rounded-full animate-spin" />
          <span className="text-[13px]">Loading mods...</span>
        </div>
      </div>
    );
  }

  if (totalCount === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-bg-elevated flex items-center justify-center">
            <Package className="w-6 h-6 text-text-tertiary" strokeWidth={1.5} />
          </div>
          <p className="text-[14px] text-text-primary font-medium">No mods installed</p>
          <p className="text-[13px] text-text-tertiary mt-1.5">
            Drop .zip files here to add mods
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center px-6 py-2.5 border-b border-border-subtle text-[12px] text-text-tertiary font-medium">
        <div className="flex-1">Name</div>
        <div className="w-[180px]">File</div>
        <div className="w-[140px] text-right">Actions</div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {mods.map((mod) => (
          <ModListItem
            key={mod.id}
            mod={mod}
            onToggle={() => toggleMod(mod)}
            onDelete={() => openDeleteConfirm(mod.id)}
            isUpdating={isModUpdating(mod.id)}
          />
        ))}
      </div>
    </div>
  );
}
