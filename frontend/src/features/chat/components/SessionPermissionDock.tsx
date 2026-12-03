import React from "react";
import { ShieldAlert, Sparkles } from "lucide-react";
import type { ChatPermissionRequest } from "@charan-interiors/contracts";
import {
  OpenCodeQuestionCard,
  OPENCODE_QUESTION_CONTRAST_BTN,
  OPENCODE_QUESTION_GHOST_BTN,
  OPENCODE_QUESTION_NEUTRAL_BTN,
} from "./intelligent-ui/OpenCodeQuestionCard";
import {
  formatPermissionActionKindLabel,
  type PermissionDecision,
} from "../state/permissionGate";

interface SessionPermissionDockProps {
  request: ChatPermissionRequest;
  activeEffort?: string;
  onDecision: (decision: PermissionDecision) => void;
}

const SANDBOX_LABELS: Record<NonNullable<ChatPermissionRequest["sandboxScope"]>, string> = {
  workspace: "Workspace sandbox",
  read_only: "Read-only sandbox",
  external: "External scope",
};

/**
 * Inline Codex / OpenCode permission confirmation dock rendered inside the morphed composer slot
 * whenever Sara proposes a consequential mutation or external action.
 */
export const SessionPermissionDock: React.FC<SessionPermissionDockProps> = ({
  request,
  activeEffort,
  onDecision,
}) => {
  const effortLabel = request.effort || activeEffort;
  const sandboxLabel = request.sandboxScope
    ? SANDBOX_LABELS[request.sandboxScope]
    : "Workspace sandbox";

  return (
    <section
      aria-label="Action permission confirmation"
      data-testid="session-permission-dock"
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
        const inField =
          event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement;
        if (inField) return;
        if (event.key === "Escape") {
          event.preventDefault();
          onDecision("decline");
        } else if (event.key === "y" || event.key === "Y") {
          event.preventDefault();
          onDecision("approve_once");
        } else if (event.key === "a" || event.key === "A") {
          event.preventDefault();
          onDecision("approve_thread");
        }
      }}
    >
      <OpenCodeQuestionCard
        footer={
          <>
            <button
              type="button"
              onClick={() => onDecision("decline")}
              className={OPENCODE_QUESTION_GHOST_BTN}
            >
              Decline
            </button>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onDecision("approve_thread")}
                className={OPENCODE_QUESTION_NEUTRAL_BTN}
              >
                Approve for thread
              </button>
              <button
                type="button"
                onClick={() => onDecision("approve_once")}
                className={OPENCODE_QUESTION_CONTRAST_BTN}
              >
                Approve once
              </button>
            </div>
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 border border-amber-200/80">
              <ShieldAlert size={13} aria-hidden="true" />
            </span>
            <span className="text-[12px] font-medium text-neutral-900">
              Confirmation required
            </span>
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10.5px] font-medium text-neutral-700">
              {formatPermissionActionKindLabel(request.actionKind)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-neutral-500 tabular-nums">
            <span className="rounded-full border border-neutral-200/90 bg-neutral-50 px-2 py-0.5">
              {sandboxLabel}
            </span>
            {effortLabel && (
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200/90 bg-neutral-50 px-2 py-0.5">
                <Sparkles size={10} aria-hidden="true" />
                Effort: {effortLabel}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-2">
            <h4 className="text-[13px] font-semibold text-neutral-950">{request.title}</h4>
            <code className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-700">
              {request.target}
            </code>
          </div>
          <p className="text-[12.5px] leading-relaxed text-neutral-600">{request.summary}</p>
        </div>

        {request.details && request.details.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-neutral-100 bg-neutral-50/70 px-2.5 py-2 text-[11.5px] text-neutral-600">
            {request.details.map((detail, idx) => (
              <li key={`${detail}-${idx}`} className="flex items-start gap-1.5">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-neutral-400" />
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        )}
      </OpenCodeQuestionCard>
    </section>
  );
};
