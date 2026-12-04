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
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-neutral-200 bg-white text-neutral-900 shadow-2xl"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="font-serif text-lg font-medium text-neutral-950">Sources</h2>
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums">
            {sources.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sources panel"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 border-0 bg-transparent"
        >
          <X size={16} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {webSources.length > 0 && (
          <section aria-label="Web sources" className="space-y-1.5">
            <h3 className="px-1 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
              Web ({webSources.length})
            </h3>
            <ul className="space-y-1.5">
              {webSources.map((src, idx) => (
                <li key={`${src.url}-${idx}`}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-start gap-2.5 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs transition-colors hover:bg-neutral-50"
                  >
                    <Globe
                      size={14}
                      className="mt-0.5 shrink-0 text-neutral-400 group-hover:text-neutral-700"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate font-medium text-neutral-900">{src.title}</p>
                      <p className="truncate text-[11px] text-neutral-500">
                        {src.snippet || src.url}
                      </p>
                    </div>
                    <ArrowUpRight
                      size={13}
                      className="mt-0.5 shrink-0 text-neutral-400 group-hover:text-neutral-800"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {contextSources.length > 0 && (
          <section aria-label="Context sources" className="space-y-1.5">
            <h3 className="px-1 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
              Attached context ({contextSources.length})
            </h3>
            <ul className="space-y-1.5">
              {contextSources.map((src, idx) => (
                <li
                  key={`${src.title}-${idx}`}
                  className="flex items-start gap-2.5 rounded-2xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-2.5 text-xs"
                >
                  <FileText size={14} className="mt-0.5 shrink-0 text-neutral-500" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate font-medium text-neutral-900">{src.title}</p>
                    {src.snippet && (
                      <p className="line-clamp-2 text-[11px] text-neutral-500">{src.snippet}</p>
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
