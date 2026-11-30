import React from "react";
import { Check, LoaderCircle } from "lucide-react";

export interface ContextCompactionControlsProps {
  temporary: boolean;
  status: string;
  canCompact: boolean;
  compacting: boolean;
  onCompact: () => void;
  onCancel: () => void;
}

export function ContextCompactionControls(props: ContextCompactionControlsProps) {
  if (props.temporary) return null;
  const hasCheckpoint = props.status === "Conversation checkpoint active" || props.status === "Conversation compacted";
  const statusText = props.compacting
    ? "Compacting context · This can take a few minutes"
    : hasCheckpoint
      ? "Context compacted"
      : props.status;
  return (
    <div data-testid="context-compaction-controls" className="mx-auto mb-2 flex min-h-9 w-full items-center gap-2 border-y border-neutral-100 bg-neutral-50/70 px-3 py-1.5 text-sm text-neutral-600">
      {statusText ? (
        <span role="status" aria-live="polite" className="flex min-w-0 items-center gap-2">
          {props.compacting ? (
            <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin text-neutral-600" />
          ) : hasCheckpoint ? (
            <Check aria-hidden="true" className="size-4 shrink-0 text-neutral-700" />
          ) : null}
          <span>{statusText}</span>
        </span>
      ) : <span aria-hidden="true" />}
      {(props.compacting || props.canCompact) && (
        <button
          type="button"
          onClick={props.compacting ? props.onCancel : props.onCompact}
          className={`shrink-0 text-neutral-600 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900 ${props.compacting ? "" : "ml-auto"}`}
        >
          {props.compacting ? "Cancel" : "Compact context"}
        </button>
      )}
    </div>
  );
}
