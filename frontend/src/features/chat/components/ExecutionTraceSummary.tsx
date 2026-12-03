import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ChatMessage } from "./chatTypes";
import { deriveExecutionTraceView } from "../state/executionTrace";

interface ExecutionTraceSummaryProps {
  message: ChatMessage;
  isLatest?: boolean;
  onOpenReviewPane?: (messageId: string) => void;
}

/**
 * Compact Codex-style execution trace bar: concise timing + tool call summary,
 * optional token breakdown (input / cached / output), and output deltas.
 */
export const ExecutionTraceSummary: React.FC<ExecutionTraceSummaryProps> = ({
  message,
  isLatest = false,
  onOpenReviewPane,
}) => {
  const [expanded, setExpanded] = useState(false);
  const trace = deriveExecutionTraceView(message);
  if (!trace) return null;

  const hasDetails =
    Boolean(trace.tokens) || trace.deltas.length > 0 || trace.toolSummaries.length > 0;

  return (
    <div className={isLatest ? "chat-thinking-status" : ""}>
      <div className="flex flex-wrap items-center gap-2">
        {hasDetails ? (
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            aria-expanded={expanded}
            className="chat-thinking-complete inline-flex items-center gap-1.5 rounded-full py-0.5 text-[13px] font-[440] text-[#808080] hover:text-neutral-900 select-none leading-5 tabular-nums border-0 bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            <span className="leading-5">{trace.headline}</span>
            {trace.tokens && (
              <span className="hidden sm:inline text-[11px] text-neutral-400">
                · {trace.tokens.inputLabel} in
                {trace.tokens.cachedLabel ? ` / ${trace.tokens.cachedLabel} cached` : ""}
                {` / ${trace.tokens.outputLabel} out`}
              </span>
            )}
            {trace.totalLinesAdded > 0 && (
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 leading-none">
                +{trace.totalLinesAdded}
              </span>
            )}
            <ChevronDown
              size={12}
              aria-hidden="true"
              className={`text-neutral-400 transition-transform duration-150 ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : (
          <div className="chat-thinking-complete inline-flex items-center gap-1.5 py-0.5 text-[13px] font-[440] text-[#808080] select-none leading-5 tabular-nums">
            <span className="leading-5">{trace.headline}</span>
          </div>
        )}
      </div>

      {expanded && hasDetails && (
        <div
          className="mt-1.5 rounded-xl border border-neutral-200/80 bg-neutral-50/75 px-3 py-2 text-[11.5px] text-neutral-600 space-y-1.5"
          aria-label="Execution trace details"
        >
          {trace.tokens && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="font-medium text-neutral-700">Tokens</span>
              <span>
                Input <strong className="font-medium text-neutral-900">{trace.tokens.inputLabel}</strong>
              </span>
              {trace.tokens.cachedLabel && (
                <span>
                  Cached{" "}
                  <strong className="font-medium text-neutral-900">{trace.tokens.cachedLabel}</strong>
                  {trace.tokens.cacheHitPercent !== undefined
                    ? ` (${trace.tokens.cacheHitPercent}%)`
                    : ""}
                </span>
              )}
              <span>
                Output <strong className="font-medium text-neutral-900">{trace.tokens.outputLabel}</strong>
              </span>
            </div>
          )}

          {trace.deltas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
              <span className="font-medium text-neutral-700 mr-1">Deltas</span>
              {trace.deltas.slice(0, 4).map((diff) => (
                <button
                  key={diff.id}
                  type="button"
                  onClick={() => onOpenReviewPane?.(message.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[11px] text-neutral-700 hover:bg-neutral-100 border-solid"
                >
                  <span className="truncate max-w-[140px]">{diff.title}</span>
                  <span className="font-mono text-[10px] text-emerald-700">+{diff.linesAdded}</span>
                </button>
              ))}
              {onOpenReviewPane && (
                <button
                  type="button"
                  onClick={() => onOpenReviewPane(message.id)}
                  className="ml-auto text-[11px] font-medium text-neutral-600 hover:text-neutral-950 border-0 bg-transparent"
                >
                  Open review
                </button>
              )}
            </div>
          )}

          {trace.toolSummaries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 tabular-nums">
              <span className="font-medium text-neutral-700 mr-1">Tools</span>
              {trace.toolSummaries.map((tool, index) => (
                <span
                  key={`${tool.name}-${index}`}
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-200/80 bg-white px-1.5 py-0.5 text-[10.5px] text-neutral-600"
                  title={tool.summary}
                >
                  <span className="font-mono text-neutral-800">{tool.name}</span>
                  {tool.durationLabel && <span className="text-neutral-400">{tool.durationLabel}</span>}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
