import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import type { ChapterChatThread } from "../services/chapterChatThreads";

type ChatScope = "chapter" | "document";

interface ChapterChatThreadMenuProps {
  threads: ChapterChatThread[];
  activeThreadId?: string;
  scope: ChatScope;
  scopeName: string;
  scopeTitle: string;
  disabled?: boolean;
  onSelectScope: (scope: ChatScope) => void;
  onNewThread: () => void;
  onSelectThread: (threadId: string) => void;
  onRenameThread: (threadId: string, title: string) => void;
  onDeleteThread: (threadId: string) => void;
}

export const ChapterChatThreadMenu: React.FC<ChapterChatThreadMenuProps> = ({
  threads,
  activeThreadId,
  scope,
  scopeName,
  scopeTitle,
  disabled = false,
  onSelectScope,
  onNewThread,
  onSelectThread,
  onRenameThread,
  onDeleteThread,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const activeThread = threads.find((thread) => thread.id === activeThreadId);
  const recentThreads = [...threads].sort((left, right) => right.updatedAt - left.updatedAt);

  useEffect(() => {
    if (disabled) setIsOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setRenamingThreadId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setRenamingThreadId(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={menuRef} className="relative ml-auto shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={`${isOpen ? "Close" : "Open"} chapter chat menu${activeThread ? `, current chat ${activeThread.title}` : ""}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50"
      >
        <ChevronDown
          size={17}
          aria-hidden="true"
          className={`shrink-0 text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Manage chat threads"
          className="absolute right-0 top-10 z-40 w-[min(18rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-lg"
        >
          <div className="border-b border-neutral-100 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-neutral-900">{scopeName} chat</p>
              <p className="mt-0.5 truncate text-[10px] text-neutral-500">{scopeTitle}</p>
            </div>
          </div>
          <div
            className="flex items-center gap-1 border-b border-neutral-100 px-3 py-1.5"
            role="tablist"
            aria-label="Chat scope"
          >
            {(
              [
                ["chapter", "Chapter"],
                ["document", "All Chapters"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={scope === value}
                onClick={() => {
                  onSelectScope(value);
                  setRenamingThreadId(null);
                  setTitleDraft("");
                }}
                className={`h-7 flex-1 rounded-lg px-2 text-[10px] font-medium transition-colors ${
                  scope === value
                    ? "bg-neutral-900 text-white"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="border-b border-neutral-100 px-3 py-1.5">
            <button
              type="button"
              onClick={() => {
                onNewThread();
                setRenamingThreadId(null);
                setTitleDraft("");
              }}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 text-[11px] font-medium text-white transition-colors hover:bg-neutral-700"
            >
              <Plus size={13} aria-hidden="true" />
              New chat
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {recentThreads.map((thread) => (
              <div
                key={thread.id}
                className={`flex items-center gap-1 rounded-xl p-1 ${
                  thread.id === activeThreadId ? "bg-neutral-100" : "hover:bg-neutral-50"
                }`}
              >
                {renamingThreadId === thread.id ? (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-1"
                    onSubmit={(event) => {
                      event.preventDefault();
                      onRenameThread(thread.id, titleDraft);
                      setRenamingThreadId(null);
                      setTitleDraft("");
                    }}
                  >
                    <input
                      autoFocus
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      maxLength={60}
                      aria-label="Thread name"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2 text-xs text-neutral-900 outline-none focus:border-neutral-400"
                    />
                    <button
                      type="submit"
                      aria-label="Save thread name"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-700 hover:bg-white"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingThreadId(null);
                        setTitleDraft("");
                      }}
                      aria-label="Cancel rename"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-white"
                    >
                      <X size={14} />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      setIsOpen(false);
                    }}
                    className="min-w-0 flex-1 truncate rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-neutral-800"
                  >
                    {thread.title}
                    {thread.messages.length === 0 && (
                      <span className="ml-1.5 text-[10px] font-normal text-neutral-400">Empty</span>
                    )}
                  </button>
                )}
                {renamingThreadId !== thread.id && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingThreadId(thread.id);
                        setTitleDraft(thread.title);
                      }}
                      aria-label={`Rename ${thread.title}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white hover:text-neutral-900"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteThread(thread.id)}
                      aria-label={`Delete ${thread.title}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white hover:text-rose-700"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
