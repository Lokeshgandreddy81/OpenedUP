import React from "react";

export const ChatPageSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading chat"
      data-chat-surface="opencode"
      className="fixed inset-0 flex overflow-hidden bg-[var(--surface-base,#ffffff)] animate-pulse"
    >
      {/* 46px OpenCode icon rail */}
      <div className="hidden md:flex w-[46px] h-full shrink-0 flex-col items-center gap-3 border-r border-[var(--border-weak,rgba(0,0,0,0.08))] bg-[var(--surface-raised,#fafafa)] py-3">
        <div className="h-6 w-6 rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
        <div className="h-6 w-6 rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
        <div className="h-6 w-6 rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
      </div>

      {/* 248px OpenCode sidebar drawer */}
      <div className="hidden lg:flex w-[248px] h-full shrink-0 flex-col gap-3 border-r border-[var(--border-weak,rgba(0,0,0,0.08))] bg-[var(--surface-raised,#fafafa)] p-3">
        <div className="h-8 w-full rounded-[8px] bg-[var(--surface-inset,#f2f2f2)]" />
        <div className="mt-2 flex flex-col gap-1.5">
          <div className="h-7 w-full rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
          <div className="h-7 w-4/5 rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
          <div className="h-7 w-full rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
        </div>
      </div>

      {/* Main chat window skeleton */}
      <div className="flex-1 flex flex-col h-full bg-[var(--surface-base,#ffffff)]">
        <div className="h-12 px-5 flex items-center justify-between">
          <div className="h-5 w-40 rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
          <div className="h-7 w-7 rounded-[6px] bg-[var(--surface-inset,#f2f2f2)]" />
        </div>
        <div className="flex-1 p-6 flex flex-col justify-end gap-4 max-w-[900px] mx-auto w-full">
          <div className="h-10 w-2/3 rounded-[10px] bg-[var(--surface-inset,#f2f2f2)]" />
          <div className="h-24 w-full rounded-[10px] bg-[var(--surface-raised,#fafafa)]" />
          <div className="h-16 w-full rounded-[10px] bg-[var(--surface-inset,#f2f2f2)] mt-2" />
        </div>
      </div>
    </div>
  );
};

export default ChatPageSkeleton;
