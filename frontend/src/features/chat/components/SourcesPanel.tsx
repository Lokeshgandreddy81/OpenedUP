import React from "react";
import { ArrowUpRight, FileText, Globe, X } from "lucide-react";
import type { ChatSource } from "./chatTypes";

interface SourcesPanelProps {
  sources: readonly ChatSource[];
  onClose: () => void;
}

export const SourcesPanel: React.FC<SourcesPanelProps> = ({ sources, onClose }) => {
  const webSources = sources.filter((s) => Boolean(s.url));
  const contextSources = sources.filter((s) => !s.url);

  return (
    <aside
      role="region"
      aria-label="Turn sources"
      data-testid="turn-sources-panel"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[var(--border-weak,rgba(0,0,0,0.08))] bg-[var(--surface-raised,#fafafa)] text-[var(--text-strong,#161616)] shadow-[0_12px_40px_-12px_rgba(0,0,0,0.12)] md:static md:z-auto md:w-[380px] md:max-w-none md:shrink-0 md:shadow-none"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-[14px] font-medium tracking-[-0.01em] text-[var(--text-strong,#161616)]">
            Sources
          </h2>
          <span className="rounded-[5px] bg-white px-2 py-0.5 text-[11px] font-medium text-[var(--text-weak,#5c5c5c)] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.08)] tabular-nums">
            {sources.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sources panel"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border-0 bg-transparent text-[var(--text-muted,#808080)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-strong,#161616)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7698fd] cursor-pointer"
        >
          <X size={15} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 space-y-4">
        {webSources.length > 0 && (
          <section aria-label="Web sources" className="space-y-1.5">
            <h3 className="px-1 text-[11px] font-medium text-[var(--text-muted,#808080)]">
              Web ({webSources.length})
            </h3>
            <ul className="space-y-1.5">
              {webSources.map((src, idx) => (
                <li key={`${src.url}-${idx}`}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-start gap-2.5 rounded-[8px] bg-white px-3 py-2.5 text-[13px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.08)] transition-colors hover:bg-[var(--surface-inset,#f2f2f2)]"
                  >
                    <Globe
                      size={14}
                      className="mt-0.5 shrink-0 text-[var(--text-muted,#808080)] group-hover:text-[var(--text-strong,#161616)]"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate font-medium text-[var(--text-strong,#161616)]">
                        {src.title}
                      </p>
                      <p className="truncate text-[12px] text-[var(--text-weak,#5c5c5c)]">
                        {src.snippet || src.url}
                      </p>
                    </div>
                    <ArrowUpRight
                      size={13}
                      className="mt-0.5 shrink-0 text-[var(--text-muted,#808080)] group-hover:text-[var(--text-strong,#161616)]"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {contextSources.length > 0 && (
          <section aria-label="Context sources" className="space-y-1.5">
            <h3 className="px-1 text-[11px] font-medium text-[var(--text-muted,#808080)]">
              Attached context ({contextSources.length})
            </h3>
            <ul className="space-y-1.5">
              {contextSources.map((src, idx) => (
                <li
                  key={`${src.title}-${idx}`}
                  className="flex items-start gap-2.5 rounded-[8px] bg-white px-3 py-2.5 text-[13px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.08)]"
                >
                  <FileText
                    size={14}
                    className="mt-0.5 shrink-0 text-[var(--text-muted,#808080)]"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate font-medium text-[var(--text-strong,#161616)]">
                      {src.title}
                    </p>
                    {src.snippet && (
                      <p className="line-clamp-2 text-[12px] text-[var(--text-weak,#5c5c5c)]">
                        {src.snippet}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
};
