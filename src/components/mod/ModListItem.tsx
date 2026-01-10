import { Trash2, MoreVertical, Car, Map, Layout, Layers, HelpCircle } from "lucide-react";
import { formatFileSize, formatDate } from "@/lib/formatters";
import type { ModInfo, ModType } from "@/types";

interface ModListItemProps {
  mod: ModInfo;
  onToggle: () => void;
  onDelete: () => void;
  isUpdating?: boolean;
}

const modTypeConfig: Record<ModType, { icon: typeof Car; label: string; color: string }> = {
  vehicle: { icon: Car, label: "Vehicle", color: "text-blue-400 bg-blue-400/10" },
  map: { icon: Map, label: "Map", color: "text-green-400 bg-green-400/10" },
  ui: { icon: Layout, label: "UI", color: "text-purple-400 bg-purple-400/10" },
  sound: { icon: Layers, label: "Sound", color: "text-yellow-400 bg-yellow-400/10" },
  mixed: { icon: Layers, label: "Mixed", color: "text-orange-400 bg-orange-400/10" },
  unknown: { icon: HelpCircle, label: "Other", color: "text-text-tertiary bg-bg-elevated" },
};

export function ModListItem({
  mod,
  onToggle,
  onDelete,
  isUpdating = false,
}: ModListItemProps) {
  const typeConfig = modTypeConfig[mod.modType];
  const TypeIcon = typeConfig.icon;

  return (
    <div className="flex items-center px-6 py-3 border-b border-border-subtle hover:bg-bg-elevated/30 transition-colors duration-150">
      <div className="flex-1 flex items-center gap-3 min-w-0">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${typeConfig.color.split(' ')[1]}`}>
          <TypeIcon className={`w-5 h-5 ${typeConfig.color.split(' ')[0]}`} strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className={`text-[13px] font-medium truncate ${mod.enabled ? "text-text-primary" : "text-text-secondary"}`}>
              {mod.name}
            </p>
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${typeConfig.color}`}>
              {typeConfig.label}
            </span>
          </div>
          <p className="text-[12px] text-text-tertiary truncate">
            {mod.fileName}
          </p>
        </div>
      </div>

      <div className="w-[180px] shrink-0">
        <p className="text-[13px] text-text-secondary">
          {formatFileSize(mod.size)}
        </p>
        <p className="text-[12px] text-text-tertiary">
          {formatDate(mod.dateModified)}
        </p>
      </div>

      <div className="w-[140px] flex items-center justify-end gap-2 shrink-0">
        <button
          onClick={onToggle}
          disabled={isUpdating}
          className="relative w-11 h-6 rounded-full transition-colors duration-150 disabled:opacity-50 shrink-0"
          style={{ background: mod.enabled ? "#22c55e" : "var(--color-bg-muted)" }}
        >
          <div
            className="absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-150"
            style={{
              left: mod.enabled ? "calc(100% - 20px)" : "4px",
            }}
          />
        </button>

        <button
          onClick={onDelete}
          className="p-2 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-elevated transition-colors duration-150"
        >
          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
        </button>

        <button
          className="p-2 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-elevated transition-colors duration-150"
        >
          <MoreVertical className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
