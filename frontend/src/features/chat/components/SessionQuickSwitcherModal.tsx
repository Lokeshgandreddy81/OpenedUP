import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, SquarePen, PanelLeft, Pin, Loader2, CornerDownLeft, X } from "lucide-react";
import type { ChatConversation } from "./chatTypes";

interface SessionQuickSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: ChatConversation[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onToggleSidebar: () => void;
}

interface QuickSwitcherItem {
  id: string;
  kind: "action" | "conversation";
  label: string;
  meta?: string;
  isPinned?: boolean;
  isLoading?: boolean;
  hasDot?: boolean;
  isActive?: boolean;
  onSelect: () => void;
}

export const SessionQuickSwitcherModal: React.FC<SessionQuickSwitcherModalProps> = ({
  isOpen,
  onClose,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onToggleSidebar,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setSelectedIndex(0);
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  const items = useMemo<QuickSwitcherItem[]>(() => {
    const trimmed = query.trim().toLowerCase();
    const visible = conversations.filter((c) => !c.isArchived);
    const matchedConversations = visible.filter((c) => {
      if (!trimmed) return true;
      return (
        c.title.toLowerCase().includes(trimmed) ||
        (c.badge && c.badge.toLowerCase().includes(trimmed))
      );
    });

    const convItems: QuickSwitcherItem[] = matchedConversations.map((c) => ({
      id: `conv-${c.id}`,
      kind: "conversation",
      label: c.title || "Untitled session",
      meta: c.badge || c.lastUpdated || undefined,
      isPinned: c.isPinned,
      isLoading: c.isLoading,
      hasDot: c.hasDot,
      isActive: c.id === activeConversationId,
      onSelect: () => {
        onSelectConversation(c.id);
        onClose();
      },
    }));

    const baseActions: QuickSwitcherItem[] = [
      {
        id: "action-new-chat",
        kind: "action",
        label: "New session",
        meta: "⌘N",
        onSelect: () => {
          onNewChat();
          onClose();
        },
      },
      {
        id: "action-toggle-sidebar",
        kind: "action",
        label: "Toggle sidebar",
        meta: "⌘⇧S",
        onSelect: () => {
          onToggleSidebar();
          onClose();
        },
      },
    ];
    const actions = baseActions.filter((a) => !trimmed || a.label.toLowerCase().includes(trimmed));

    return [...convItems, ...actions];
  }, [
    activeConversationId,
    conversations,
    onClose,
    onNewChat,
    onSelectConversation,
    onToggleSidebar,
    query,
  ]);

  useEffect(() => {
    setSelectedIndex((prev) => {
      if (items.length === 0) return 0;
      return Math.min(prev, items.length - 1);
    });
  }, [items.length]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-black/25 pt-[14vh] px-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick switch session"
        className="w-full max-w-[520px] overflow-hidden rounded-[12px] border border-[var(--border-weak,rgba(0,0,0,0.1))] bg-[var(--surface-base,#ffffff)] shadow-[0_18px_48px_-12px_rgba(0,0,0,0.22)]"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-weak,rgba(0,0,0,0.08))] px-3.5 py-2.5">
          <Search
            size={15}
            strokeWidth={1.75}
            className="shrink-0 text-[var(--text-muted,#808080)]"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (items.length > 0) setSelectedIndex((i) => (i + 1) % items.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (items.length > 0)
                  setSelectedIndex((i) => (i - 1 + items.length) % items.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                const item = items[selectedIndex];
                item?.onSelect();
              }
            }}
            placeholder="Switch session or run command…"
            className="w-full border-0 bg-transparent text-[13px] text-[var(--text-strong,#161616)] placeholder:text-[var(--text-muted,#808080)] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick switcher"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--text-muted,#808080)] hover:bg-[var(--surface-inset,#f2f2f2)] hover:text-[var(--text-strong,#161616)] cursor-pointer"
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="px-3 py-8 text-center text-[12.5px] text-[var(--text-muted,#808080)]">
              No matching sessions
            </div>
          ) : (
            items.map((item, idx) => {
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                  className={`flex w-full items-center gap-2.5 rounded-[8px] border-0 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-[var(--surface-inset,#f2f2f2)] text-[var(--text-strong,#161616)]"
                      : "bg-transparent text-[var(--text-weak,#5c5c5c)] hover:bg-[var(--surface-raised,#fafafa)]"
                  }`}
                >
                  {item.kind === "action" ? (
                    item.id === "action-new-chat" ? (
                      <SquarePen
                        size={14}
                        strokeWidth={1.75}
                        className="shrink-0 text-[var(--text-muted,#808080)]"
                      />
                    ) : (
                      <PanelLeft
                        size={14}
                        strokeWidth={1.75}
                        className="shrink-0 text-[var(--text-muted,#808080)]"
                      />
                    )
                  ) : item.isLoading ? (
                    <Loader2
                      size={14}
                      strokeWidth={1.75}
                      className="shrink-0 animate-spin text-[var(--text-muted,#808080)]"
                    />
                  ) : (
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        item.isActive
                          ? "bg-[var(--text-strong,#161616)]"
                          : item.hasDot
                            ? "bg-emerald-500"
                            : "bg-[var(--border-weak,rgba(0,0,0,0.16))]"
                      }`}
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                    {item.label}
                  </span>
                  {item.isPinned && (
                    <Pin
                      size={11}
                      strokeWidth={1.75}
                      className="shrink-0 text-[var(--text-muted,#808080)]"
                    />
                  )}
                  {item.meta && (
                    <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted,#808080)]">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-weak,rgba(0,0,0,0.08))] bg-[var(--surface-raised,#fafafa)] px-3.5 py-2 text-[11px] text-[var(--text-muted,#808080)]">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span className="inline-flex items-center gap-1 font-mono">
            <CornerDownLeft size={11} />
            Switch
          </span>
        </div>
      </div>
    </div>
  );
};
