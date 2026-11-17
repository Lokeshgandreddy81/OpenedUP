import React, { useEffect, useState } from "react";
import { Check, MessageSquarePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import type { ChapterChatThread } from "../services/chapterChatThreads";

interface ChapterChatThreadMenuProps {
  threads: ChapterChatThread[];
  activeThreadId?: string;
  scopeName: string;
  scopeTitle: string;
  disabled?: boolean;
  onNewThread: () => void;
  onSelectThread: (threadId: string) => void;
  onRenameThread: (threadId: string, title: string) => void;
  onClearThread: (threadId: string) => void;
}

export const ChapterChatThreadMenu: React.FC<ChapterChatThreadMenuProps> = ({
  threads,
  activeThreadId,
  scopeName,
  scopeTitle,
  disabled = false,
  onNewThread,
  onSelectThread,
  onRenameThread,
  onClearThread,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const activeThread = threads.find((thread) => thread.id === activeThreadId);
  const recentThreads = [...threads].sort((left, right) => right.updatedAt - left.updatedAt);

  useEffect(() => {
    if (disabled) setIsOpen(false);
  }, [disabled]);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={`Chat threads${activeThread ? `, current thread ${activeThread.title}` : ""}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-neutral-200/70 bg-white px-2.5 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
      >
        <MessageSquarePlus size={13} aria-hidden="true" />
        <span className="hidden sm:inline">Threads</span>
        <span className="font-mono tabular-nums text-neutral-500">{threads.length}</span>
        {activeThread && (
          <span className="hidden max-w-32 truncate border-l border-neutral-200 pl-2 text-neutral-500 md:inline">
            {activeThread.title}
          </span>
        )}
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Manage chat threads"
          className="absolute right-0 top-10 z-30 w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-neutral-100 px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-900">{scopeName} threads</p>
              <p className="mt-0.5 truncate text-[10px] text-neutral-500">{scopeTitle}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onNewThread();
                setRenamingThreadId(null);
                setTitleDraft("");
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-neutral-900 px-3 text-[11px] font-medium text-white transition-colors hover:bg-neutral-700"
            >
              <Plus size={13} aria-hidden="true" />
              New thread
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto p-1.5">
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
                    className="min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-left text-xs font-medium text-neutral-800"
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
                      title="Rename thread"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white hover:text-neutral-900"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onClearThread(thread.id)}
                      aria-label={`Clear ${thread.title}`}
                      title="Clear thread messages"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white hover:text-rose-700"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="border-t border-neutral-100 px-3.5 py-2 text-[10px] text-neutral-400">
            Threads stay with this {scopeName.toLowerCase()}.
          </div>
        </div>
      )}
    </div>
  );
};
