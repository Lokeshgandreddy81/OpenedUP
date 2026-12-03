import React, { useState } from "react";
import { ArrowUpRight, ChevronDown, Code2, FileCode2, Layers, X } from "lucide-react";
import type { TurnDiffItem } from "../state/turnDiffs";

interface SessionReviewDrawerProps {
  items: readonly TurnDiffItem[];
  focusMessageId?: string | null;
  onClose: () => void;
  onJumpToMessage?: (messageId: string) => void;
}

export const SessionReviewDrawer: React.FC<SessionReviewDrawerProps> = ({
  items,
  focusMessageId = null,
  onClose,
  onJumpToMessage,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  return (
    <aside
      role="region"
      aria-label="Conversation review"
      data-testid="session-review-drawer"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-neutral-200 bg-white text-neutral-900 shadow-2xl"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="font-serif text-lg font-medium text-neutral-950">Review</h2>
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums">
            {items.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close review panel"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 border-0 bg-transparent"
        >
          <X size={16} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 px-4 py-6 text-center text-xs text-neutral-500">
            Generated code blocks, diagrams, and agent files in this conversation will appear here for review.
          </div>
        ) : (
          items.map((item) => {
            const isFocused = focusMessageId === item.messageId;
            const isOpen = expandedIds[item.id] ?? isFocused;
            const Icon =
              item.kind === "visual" ? Layers : item.kind === "file" ? FileCode2 : Code2;
            return (
              <section
                key={item.id}
                className={`rounded-2xl border bg-white transition-colors ${
                  isFocused ? "border-neutral-400" : "border-neutral-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIds((prev) => ({ ...prev, [item.id]: !isOpen }))
                    }
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded-md"
                  >
                    <Icon size={14} className="shrink-0 text-neutral-500" />
                    <span className="truncate text-xs font-medium text-neutral-900">
                      {item.title}
                    </span>
                    <span className="shrink-0 rounded-full bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 tabular-nums">
                      +{item.linesAdded}
                    </span>
                    <ChevronDown
                      size={13}
                      className={`ml-auto shrink-0 text-neutral-400 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {onJumpToMessage && (
                    <button
                      type="button"
                      onClick={() => onJumpToMessage(item.messageId)}
                      title="Jump to message"
                      aria-label={`Jump to ${item.title} in chat`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    >
                      <ArrowUpRight size={13} />
                    </button>
                  )}
                </div>
                {isOpen && item.preview && (
                  <pre className="max-h-56 overflow-auto border-t border-neutral-100 bg-neutral-50/60 px-3.5 py-2.5 font-mono text-[11px] leading-5 text-neutral-800 whitespace-pre">
                    <code>{item.preview}</code>
                  </pre>
                )}
              </section>
            );
          })
        )}
      </div>
    </aside>
  );
};
