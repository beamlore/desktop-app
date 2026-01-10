import { Search, X, Filter } from "lucide-react";
import { ModList } from "@/components/mod";
import { useMods, useBeamNG } from "@/hooks";
import { useUIStore } from "@/stores";

export function ModsPage() {
  const { enabledCount, totalCount } = useMods();
  const { detected, activeVersion } = useBeamNG();
  const { searchQuery, filterEnabled, filterType, setSearchQuery, setFilterEnabled, setFilterType, clearFilters } = useUIStore();

  const hasFilters = searchQuery || filterEnabled !== "all" || filterType;

  if (!detected) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-[14px] text-text-primary font-medium">BeamNG.drive not found</p>
          <p className="text-[13px] text-text-tertiary mt-1.5">
            Make sure the game is installed and has been run at least once.
          </p>
        </div>
      </div>
    );
  }

  if (!activeVersion) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-[14px] text-text-primary font-medium">Select a version</p>
          <p className="text-[13px] text-text-tertiary mt-1.5">
            Choose a BeamNG version from the sidebar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <div className="flex items-center gap-3">
          <h1 className="text-[15px] font-semibold text-text-primary">Mods</h1>
          <span className="text-[12px] text-text-tertiary bg-bg-elevated px-2 py-0.5 rounded-md font-medium">
            {enabledCount}/{totalCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search mods..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-[200px] h-8 pl-9 pr-3 rounded-lg bg-bg-base text-[13px] text-text-primary border border-border-subtle placeholder:text-text-tertiary focus:outline-none focus:border-border-default transition-colors duration-150"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-tertiary hover:text-text-secondary"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <select
            value={filterEnabled}
            onChange={(e) => setFilterEnabled(e.target.value as "all" | "enabled" | "disabled")}
            className="h-8 px-3 rounded-lg bg-bg-base text-[13px] text-text-secondary border border-border-subtle focus:outline-none focus:border-border-default transition-colors duration-150 cursor-pointer"
          >
            <option value="all">All status</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>

          <select
            value={filterType || ""}
            onChange={(e) => setFilterType(e.target.value || null)}
            className="h-8 px-3 rounded-lg bg-bg-base text-[13px] text-text-secondary border border-border-subtle focus:outline-none focus:border-border-default transition-colors duration-150 cursor-pointer"
          >
            <option value="">All types</option>
            <option value="vehicle">Vehicles</option>
            <option value="map">Maps</option>
            <option value="ui">UI</option>
            <option value="mixed">Mixed</option>
            <option value="unknown">Other</option>
          </select>

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] text-text-tertiary hover:text-text-secondary hover:bg-bg-elevated transition-colors duration-150"
            >
              <Filter className="w-3.5 h-3.5" strokeWidth={1.5} />
              Clear
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-hidden">
        <ModList />
      </div>
    </div>
  );
}
