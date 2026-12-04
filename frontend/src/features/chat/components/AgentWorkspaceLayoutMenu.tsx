import React, { useEffect, useRef, useState } from "react";
import { Check, LayoutGrid, Maximize2, Minimize2 } from "lucide-react";

export type AgentWorkspaceLayout = "auto" | "columns" | "grid" | "full";

export interface AgentWorkspaceGridSpec {
  columns: number;
  rows: number;
  scrollableRows: boolean;
  scrollableColumns: boolean;
  /** True when 3 agents in full view use a 1-tall-left + 2-stacked-right arrangement. */
  heroLeftTriple: boolean;
}

/**
 * Compute responsive grid geometry for any number of open subagent panels.
 */
export function resolveAgentWorkspaceGridSpec(
  count: number,
  layout: AgentWorkspaceLayout
): AgentWorkspaceGridSpec {
  const safeCount = Math.max(1, count);

  if (layout === "full") {
    if (safeCount === 1) {
      return {
        columns: 1,
        rows: 1,
        scrollableRows: false,
        scrollableColumns: false,
        heroLeftTriple: false,
      };
    }
    if (safeCount === 2) {
      return {
        columns: 2,
        rows: 1,
        scrollableRows: false,
        scrollableColumns: false,
        heroLeftTriple: false,
      };
    }
    if (safeCount === 3) {
      return {
        columns: 2,
        rows: 2,
        scrollableRows: false,
        scrollableColumns: false,
        heroLeftTriple: true,
      };
    }
    if (safeCount === 4) {
      return {
        columns: 2,
        rows: 2,
        scrollableRows: false,
        scrollableColumns: false,
        heroLeftTriple: false,
      };
    }
    if (safeCount <= 6) {
      return {
        columns: 3,
        rows: 2,
        scrollableRows: false,
        scrollableColumns: false,
        heroLeftTriple: false,
      };
    }
    return {
      columns: 3,
      rows: Math.ceil(safeCount / 3),
      scrollableRows: true,
      scrollableColumns: false,
      heroLeftTriple: false,
    };
  }

  if (layout === "columns") {
    return {
      columns: safeCount,
      rows: 1,
      scrollableRows: false,
      scrollableColumns: safeCount > 3,
      heroLeftTriple: false,
    };
  }

  if (layout === "grid") {
    const columns = safeCount === 1 ? 1 : safeCount <= 4 ? 2 : 3;
    const rows = Math.ceil(safeCount / columns);
    return {
      columns,
      rows,
      scrollableRows: rows > 2,
      scrollableColumns: false,
      heroLeftTriple: false,
    };
  }

  // "auto" adapts gracefully as subagents are opened one after another.
  if (safeCount === 1) {
    return {
      columns: 1,
      rows: 1,
      scrollableRows: false,
      scrollableColumns: false,
      heroLeftTriple: false,
    };
  }
  if (safeCount === 2) {
    return {
      columns: 1,
      rows: 2,
      scrollableRows: false,
      scrollableColumns: false,
      heroLeftTriple: false,
    };
  }
  if (safeCount <= 4) {
    return {
      columns: 2,
      rows: 2,
      scrollableRows: false,
      scrollableColumns: false,
      heroLeftTriple: safeCount === 3,
    };
  }
  const rows = Math.ceil(safeCount / 2);
  return {
    columns: 2,
    rows,
    scrollableRows: rows > 2,
    scrollableColumns: false,
    heroLeftTriple: false,
  };
}

function LayoutIcon({ mode }: { mode: AgentWorkspaceLayout }) {
  if (mode === "auto") {
    return (
      <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
        <rect
          x="0.75"
          y="0.75"
          width="18.5"
          height="12.5"
          rx="2.25"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <rect x="2.5" y="2.5" width="6.5" height="9" rx="1" fill="currentColor" opacity="0.85" />
        <rect
          x="10.25"
          y="2.5"
          width="7.25"
          height="4"
          rx="0.9"
          fill="currentColor"
          opacity="0.4"
        />
        <rect
          x="10.25"
          y="7.5"
          width="7.25"
          height="4"
          rx="0.9"
          fill="currentColor"
          opacity="0.4"
        />
      </svg>
    );
  }
  if (mode === "columns") {
    return (
      <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
        <rect
          x="0.75"
          y="0.75"
          width="18.5"
          height="12.5"
          rx="2.25"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <rect x="2.5" y="2.5" width="7" height="9" rx="1" fill="currentColor" opacity="0.85" />
        <rect x="10.5" y="2.5" width="7" height="9" rx="1" fill="currentColor" opacity="0.4" />
      </svg>
    );
  }
  if (mode === "grid") {
    return (
      <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
        <rect
          x="0.75"
          y="0.75"
          width="18.5"
          height="12.5"
          rx="2.25"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <rect x="2.5" y="2.5" width="7" height="4" rx="0.9" fill="currentColor" opacity="0.75" />
        <rect x="10.5" y="2.5" width="7" height="4" rx="0.9" fill="currentColor" opacity="0.75" />
        <rect x="2.5" y="7.5" width="7" height="4" rx="0.9" fill="currentColor" opacity="0.45" />
        <rect x="10.5" y="7.5" width="7" height="4" rx="0.9" fill="currentColor" opacity="0.45" />
      </svg>
    );
  }
  return (
    <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
      <rect
        x="0.75"
        y="0.75"
        width="18.5"
        height="12.5"
        rx="2.25"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <rect x="2.5" y="2.5" width="15" height="9" rx="1" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

const LAYOUT_OPTIONS: Array<{
  mode: AgentWorkspaceLayout;
  label: string;
  description: string;
}> = [
  { mode: "auto", label: "Adaptive", description: "Balances chat and open agents" },
  { mode: "columns", label: "Columns", description: "Side-by-side vertical panes" },
  { mode: "grid", label: "Grid", description: "Evenly tiled multi-agent grid" },
  { mode: "full", label: "Full view", description: "Expand agents across entire canvas" },
];

interface AgentWorkspaceLayoutMenuProps {
  layout: AgentWorkspaceLayout;
  onChangeLayout: (layout: AgentWorkspaceLayout) => void;
}

/**
 * Compact macOS-inspired layout selector popover for arranging subagent panes.
 */
export function AgentWorkspaceLayoutMenu({
  layout,
  onChangeLayout,
}: AgentWorkspaceLayoutMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative hidden xl:flex items-center gap-0.5">
      <button
        type="button"
        data-testid="agent-layout-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Arrange agent views"
        title="Arrange agent views"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
          isOpen
            ? "bg-neutral-100 text-neutral-900"
            : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        }`}
      >
        <LayoutGrid size={14} strokeWidth={1.8} aria-hidden="true" />
      </button>

      <button
        type="button"
        data-testid="agent-layout-full-toggle"
        aria-pressed={layout === "full"}
        aria-label={layout === "full" ? "Restore split view" : "Expand agents full width"}
        title={layout === "full" ? "Restore split view" : "Expand agents full width"}
        onClick={() => onChangeLayout(layout === "full" ? "auto" : "full")}
        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
          layout === "full"
            ? "bg-neutral-100 text-neutral-900"
            : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        }`}
      >
        {layout === "full" ? (
          <Minimize2 size={13.5} strokeWidth={1.85} aria-hidden="true" />
        ) : (
          <Maximize2 size={13.5} strokeWidth={1.85} aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Arrange agent views"
          className="absolute right-0 top-full z-50 mt-1.5 w-60 rounded-2xl bg-white p-1.5 text-neutral-800 shadow-2xl ring-1 ring-black/8 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="px-2.5 pt-1 pb-1.5 text-[10.5px] font-medium text-neutral-400 select-none">
            Fill &amp; Arrange
          </div>
          <div className="grid grid-cols-4 gap-1 px-1 pb-1.5 border-b border-neutral-100">
            {LAYOUT_OPTIONS.map((option) => {
              const active = option.mode === layout;
              return (
                <button
                  key={option.mode}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  title={`${option.label}: ${option.description}`}
                  onClick={() => {
                    onChangeLayout(option.mode);
                    setIsOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 transition-colors border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                    active
                      ? "bg-neutral-900 text-white"
                      : "bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                  }`}
                >
                  <LayoutIcon mode={option.mode} />
                </button>
              );
            })}
          </div>
          <div className="mt-1 space-y-0.5">
            {LAYOUT_OPTIONS.map((option) => {
              const active = option.mode === layout;
              return (
                <button
                  key={option.mode}
                  type="button"
                  onClick={() => {
                    onChangeLayout(option.mode);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                    active
                      ? "bg-neutral-100 text-neutral-950 font-medium"
                      : "text-neutral-700 hover:bg-neutral-50"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-[12px] leading-4">{option.label}</span>
                    <span className="block truncate text-[10.5px] font-normal text-neutral-400">
                      {option.description}
                    </span>
                  </span>
                  {active && <Check size={13} className="shrink-0 text-neutral-900" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
