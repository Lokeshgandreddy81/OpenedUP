import { useRef } from "react";
import { ArrowRight } from "lucide-react";
import type { ChapterChatMessage } from "../services/chapterChatThreads";

interface ChapterChatSourcesProps {
  message: Pick<ChapterChatMessage, "id" | "citations" | "findings">;
  onOpenCitation: (pageNumber: number) => void;
}

export function ChapterChatSources({ message, onOpenCitation }: ChapterChatSourcesProps) {
  const evidencePanelRef = useRef<HTMLDetailsElement>(null);
  const evidencePanelId = `chapter-evidence-panel-${encodeURIComponent(message.id)}`;
  const citations = message.citations ?? [];

  const inspectEvidence = (sourceId: string) => {
    if (!evidencePanelRef.current) return;
    evidencePanelRef.current.open = true;
    requestAnimationFrame(() =>
      document
        .getElementById(`${evidencePanelId}-${encodeURIComponent(sourceId)}`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" })
    );
  };

  return (
    <>
      {citations.length > 0 && (
        <div className="mt-3" aria-label="Answer sources">
          <div className="flex flex-wrap gap-1.5">
            {[
              ...new Map(
                citations.map((citation) => [
                  citation.pageNumber ? `page-${citation.pageNumber}` : `source-${citation.id}`,
                  citation,
                ])
              ).values(),
            ].map((citation) =>
              citation.pageNumber ? (
                <button
                  key={citation.id}
                  type="button"
                  onClick={() => onOpenCitation(citation.pageNumber!)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 hover:text-neutral-900 text-[11px] font-medium transition-colors cursor-pointer border border-neutral-200/60"
                  aria-label={`Open the PDF to source page ${citation.pageNumber}`}
                >
                  <span className="tabular-nums">Open PDF · p. {citation.pageNumber}</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              ) : (
                <span
                  key={citation.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700 text-[11px] font-medium border border-neutral-200/60"
                >
                  {citation.sourceName || "Attached file"}
                </span>
              )
            )}
          </div>
          {citations.some((citation) => citation.excerpt) && (
            <details
              id={evidencePanelId}
              ref={evidencePanelRef}
              className="group mt-2 max-w-2xl rounded-xl border border-neutral-200/70 bg-white"
            >
              <summary className="cursor-pointer list-none px-3 py-2 text-xs font-medium text-neutral-700 marker:hidden">
                <span className="group-open:hidden">Inspect cited source text</span>
                <span className="hidden group-open:inline">Hide cited source text</span>
              </summary>
              <div className="space-y-3 border-t border-neutral-100 px-3 py-3">
                {citations
                  .filter((citation) => citation.excerpt)
                  .map((citation) => (
                    <figure
                      key={citation.id}
                      id={`${evidencePanelId}-${encodeURIComponent(citation.id)}`}
                      className="min-w-0"
                    >
                      <figcaption className="mb-1 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-neutral-600">
                        <span>{citation.sourceName || "Selected document"}</span>
                        {citation.pageNumber !== undefined && (
                          <span className="tabular-nums text-neutral-500">
                            PDF page {citation.pageNumber}
                          </span>
                        )}
                        {citation.sourceName && citation.pageNumber === undefined && (
                          <span className="text-neutral-500">Source preview</span>
                        )}
                      </figcaption>
                      <blockquote className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-700">
                        {citation.excerpt}
                      </blockquote>
                    </figure>
                  ))}
              </div>
            </details>
          )}
        </div>
      )}
      {message.findings && message.findings.length > 0 && (
        <section
          className="mt-3 max-w-2xl rounded-xl border border-neutral-200/70 bg-white px-3 py-3"
          aria-label="Source comparison findings"
        >
          <h4 className="text-xs font-semibold text-neutral-800">Source comparison</h4>
          <ul className="mt-2 space-y-2.5">
            {message.findings.map((finding, index) => (
              <li
                key={`${finding.kind}-${index}`}
                className="rounded-lg bg-neutral-50 px-3 py-2.5"
              >
                <p className="text-xs leading-relaxed text-neutral-800">{finding.statement}</p>
                <span className="mt-1.5 inline-flex rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-600">
                  {finding.kind === "open_question"
                    ? "Open question"
                    : finding.kind === "agreement"
                      ? "Agreement"
                      : "Difference"}
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {finding.sourceIds.map((sourceId) => {
                    const citation = citations.find((item) => item.id === sourceId);
                    if (!citation) return null;
                    return (
                      <span key={sourceId} className="inline-flex flex-wrap items-center gap-1.5">
                        {citation.excerpt && (
                          <button
                            type="button"
                            onClick={() => inspectEvidence(sourceId)}
                            className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            Inspect {citation.sourceName || (citation.pageNumber ? `page ${citation.pageNumber}` : "source")}
                          </button>
                        )}
                        {citation.pageNumber !== undefined && (
                          <button
                            type="button"
                            onClick={() => onOpenCitation(citation.pageNumber!)}
                            className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            Open p. <span className="tabular-nums">{citation.pageNumber}</span>
                          </button>
                        )}
                        {!citation.excerpt && citation.pageNumber === undefined && (
                          <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] text-neutral-600">
                            {citation.sourceName || "Attached source"}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
