import React from "react";
import { CircleAlert } from "lucide-react";
import { OPENCODE_QUESTION_GHOST_BTN } from "./intelligent-ui/OpenCodeQuestionCard";
import { SubagentProgressIndicator } from "./SubagentProgressIndicator";

export interface ContextCompactionControlsProps {
  temporary: boolean;
  status: string;
  nearLimit: boolean;
  canCompact: boolean;
  compacting: boolean;
  onCompact: () => void;
  onCancel: () => void;
}

export function ContextCompactionControls(props: ContextCompactionControlsProps) {
  if (props.temporary) return null;

  if (props.compacting) {
    return (
      <div
        data-testid="context-compaction-controls"
        className="mx-auto mb-2 flex min-h-8 w-full items-center gap-2 rounded-[8px] bg-[var(--surface-raised,#fafafa)] px-2.5 py-1 text-[13px] text-[var(--text-weak,#5c5c5c)] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.08)]"
      >
        <span role="status" aria-live="polite" className="flex min-w-0 items-center gap-2">
          <SubagentProgressIndicator />
          <span>Compacting context…</span>
        </span>
        <button
          type="button"
          onClick={props.onCancel}
          className={`${OPENCODE_QUESTION_GHOST_BTN} ml-auto shrink-0 px-2 py-0.5 text-[12px]`}
        >
          Cancel
        </button>
      </div>
    );
  }

  if (!props.nearLimit || !props.canCompact) return null;

  return (
    <div
      data-testid="context-compaction-controls"
      className="mx-auto mb-2 flex min-h-8 w-full items-center gap-2 rounded-[8px] bg-[var(--surface-raised,#fafafa)] px-2.5 py-1 text-[13px] text-[var(--text-weak,#5c5c5c)] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.08)]"
    >
      <span role="status" aria-live="polite" className="flex min-w-0 items-center gap-2">
        <CircleAlert
          aria-hidden="true"
          className="size-3.5 shrink-0 text-[var(--text-muted,#808080)]"
        />
        <span>Context is getting close to its limit</span>
      </span>
      <button
        type="button"
        onClick={props.onCompact}
        className={`${OPENCODE_QUESTION_GHOST_BTN} ml-auto shrink-0 px-2 py-0.5 text-[12px] text-[var(--text-strong,#161616)]`}
      >
        Compact context
      </button>
    </div>
  );
}
