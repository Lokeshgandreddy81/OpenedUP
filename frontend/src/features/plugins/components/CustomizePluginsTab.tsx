import React, { useMemo, useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import {
  CHAT_PLUGINS,
  PLUGIN_CATEGORIES,
  useInstalledPluginIds,
  togglePluginInstalled,
  type ChatPluginDefinition,
  type PluginCategory,
} from "../state/pluginStore";
import { PluginCard } from "./PluginCard";
import { PluginDetailModal } from "./PluginDetailModal";

interface CustomizePluginsTabProps {
  searchQuery?: string;
  onResetSearch?: () => void;
  subTab?: "Yours" | "Discover";
  onPluginsCountChange?: (installedCount: number, totalCount: number) => void;
}

export const CustomizePluginsTab: React.FC<CustomizePluginsTabProps> = ({
  searchQuery: externalSearchQuery,
  onResetSearch,
  subTab,
  onPluginsCountChange,
}) => {
  const installedPluginIds = useInstalledPluginIds();
  const [internalSearchQuery, setInternalSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [detailPlugin, setDetailPlugin] = useState<ChatPluginDefinition | null>(null);

  const activeSearch =
    externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;
  const isInstalledSubTab = subTab === "Yours";

  // Notify parent of counts
  useEffect(() => {
    onPluginsCountChange?.(installedPluginIds.length, CHAT_PLUGINS.length);
  }, [installedPluginIds.length, onPluginsCountChange]);

  const filteredPlugins = useMemo(() => {
    return CHAT_PLUGINS.filter((plugin) => {
      // Sub-tab filtering: Yours = installed only
      if (isInstalledSubTab && !installedPluginIds.includes(plugin.id)) {
        return false;
      }

      // Category filter
      if (selectedCategory === "Installed") {
        if (!installedPluginIds.includes(plugin.id)) return false;
      } else if (selectedCategory !== "All" && plugin.category !== selectedCategory) {
        return false;
      }

      // Search filter
      const query = activeSearch.trim().toLowerCase();
      if (!query) return true;

      return (
        plugin.name.toLowerCase().includes(query) ||
        plugin.description.toLowerCase().includes(query) ||
        plugin.category.toLowerCase().includes(query) ||
        plugin.permissions.some((p) => p.toLowerCase().includes(query))
      );
    });
  }, [installedPluginIds, isInstalledSubTab, selectedCategory, activeSearch]);

  const handleResetFilters = () => {
    setSelectedCategory("All");
    if (onResetSearch) {
      onResetSearch();
    } else {
      setInternalSearchQuery("");
    }
  };

  const hasActiveFilters = selectedCategory !== "All" || activeSearch.trim().length > 0;

  return (
    <div className="space-y-4">
      {/* Search & Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Horizontal filter pill strip */}
        <div className="inline-flex items-center gap-1 bg-neutral-100 p-0.5 rounded-full select-none border-0 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setSelectedCategory("All")}
            className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer border-0 ${
              selectedCategory === "All"
                ? "bg-white text-neutral-900 shadow-xs"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            All plugins
          </button>
          {!isInstalledSubTab && (
            <button
              type="button"
              onClick={() => setSelectedCategory("Installed")}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer border-0 ${
                selectedCategory === "Installed"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              Installed ({installedPluginIds.length})
            </button>
          )}
          {PLUGIN_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer border-0 ${
                selectedCategory === cat
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Embedded search bar if external search is not provided */}
        {externalSearchQuery === undefined && (
          <div className="relative w-full sm:w-56">
            <Search
              size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
            />
            <input
              type="text"
              value={internalSearchQuery}
              onChange={(e) => setInternalSearchQuery(e.target.value)}
              placeholder="Search plugins..."
              className="w-full h-8 pl-8 pr-7 bg-neutral-100 text-[11px] text-neutral-800 rounded-full outline-none placeholder:text-neutral-400 border-0"
            />
            {internalSearchQuery && (
              <button
                type="button"
                onClick={() => setInternalSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 border-0 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live count and reset indicators */}
      <div className="flex items-center justify-between text-[11px] text-neutral-400">
        <span>
          Showing {filteredPlugins.length} of {CHAT_PLUGINS.length} plugins
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-[11px] text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer border-0 font-medium"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Plugins Grid */}
      {filteredPlugins.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredPlugins.map((plugin) => (
            <PluginCard
              key={plugin.id}
              plugin={plugin}
              isInstalled={installedPluginIds.includes(plugin.id)}
              onToggleInstall={(p) => togglePluginInstalled(p.id)}
              onViewDetails={setDetailPlugin}
            />
          ))}
        </div>
      ) : (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl bg-neutral-50/70 p-8 text-center border-0">
          <p className="text-[13px] font-medium text-neutral-800">No plugins match your filter</p>
          <p className="mt-1 max-w-sm text-[11px] text-neutral-500">
            {isInstalledSubTab
              ? "You haven’t installed any plugins yet. Switch to Discover or select All plugins to explore available extensions."
              : "Try adjusting your search keywords or clear your active category filter."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 h-7 px-3.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-medium transition-colors cursor-pointer border-0"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Plugin Details Modal */}
      <PluginDetailModal
        plugin={detailPlugin}
        isInstalled={detailPlugin ? installedPluginIds.includes(detailPlugin.id) : false}
        onToggleInstall={(p) => togglePluginInstalled(p.id)}
        onClose={() => setDetailPlugin(null)}
      />
    </div>
  );
};
export default CustomizePluginsTab;
