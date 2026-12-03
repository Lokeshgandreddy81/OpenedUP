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
  const totalLinesAdded = items.reduce((sum, item) => sum + item.linesAdded, 0);
  const totalLinesRemoved = items.reduce((sum, item) => sum + (item.linesRemoved ?? 0), 0);

  return (
    <aside
      role="region"
      aria-label="Conversation review"
      data-testid="session-review-drawer"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-black/[0.08] bg-[#fafafa] text-neutral-900 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.12)]"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-[14px] font-medium tracking-[-0.01em] text-neutral-900">Review</h2>
          <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-medium text-neutral-600 tabular-nums">
            {items.length}
          </span>
          {(totalLinesAdded > 0 || totalLinesRemoved > 0) && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-medium tabular-nums">
              <span className="text-emerald-600">+{totalLinesAdded}</span>
              {totalLinesRemoved > 0 && (
                <span className="text-rose-600">-{totalLinesRemoved}</span>
              )}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close review panel"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/[0.05] hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 border-0 bg-transparent cursor-pointer"
        >
          <X size={15} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.07] bg-white px-4 py-8 text-center text-xs text-neutral-500">
            Generated code blocks, diagrams, and agent files in this conversation will appear here for review.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white divide-y divide-black/[0.06]">
            {items.map((item) => {
              const isFocused = focusMessageId === item.messageId;
              const isOpen = expandedIds[item.id] ?? isFocused;
              const Icon =
                item.kind === "visual" ? Layers : item.kind === "file" ? FileCode2 : Code2;
              return (
                <section
                  key={item.id}
                  className={isFocused ? "bg-neutral-50/90" : "bg-white"}
                >
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-neutral-50/70">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [item.id]: !isOpen }))
                      }
                      aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded-md cursor-pointer"
                    >
                      <Icon size={14} className="shrink-0 text-neutral-400" />
                      <span className="truncate text-[13px] font-[450] text-neutral-800">
                        {item.title}
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1 font-mono text-[11.5px] font-medium tabular-nums">
                        <span className="text-emerald-600">+{item.linesAdded}</span>
                        {(item.linesRemoved ?? 0) > 0 && (
                          <span className="text-rose-600">-{item.linesRemoved}</span>
                        )}
                      </span>
                      <ChevronDown
                        size={13}
                        className={`ml-auto shrink-0 text-neutral-400 transition-transform duration-150 ${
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
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-neutral-400 hover:bg-black/[0.05] hover:text-neutral-900 border-0 bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                      >
                        <ArrowUpRight size={13} />
                      </button>
                    )}
                  </div>
                  {isOpen && item.preview && (
                    <pre className="max-h-56 overflow-auto border-t border-black/[0.05] bg-[#fafafa] px-3.5 py-2.5 font-mono text-[11px] leading-5 text-neutral-800 whitespace-pre">
                      <code>{item.preview}</code>
                    </pre>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
