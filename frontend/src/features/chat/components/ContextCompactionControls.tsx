import React from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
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
  const hasTransientStatus = Boolean(props.status) && props.status !== "Conversation checkpoint active" && props.status !== "Conversation compacted";
  if (!props.compacting && !props.nearLimit && !hasTransientStatus) return null;
  const statusText = props.compacting
    ? "Compacting context · This can take a few minutes"
    : props.nearLimit
      ? "Context is getting close to its limit"
      : props.status;
  return (
    <div data-testid="context-compaction-controls" className="mx-auto mb-2 flex min-h-8 w-full items-center gap-2 px-2 py-1 text-sm text-neutral-600">
      <span role="status" aria-live="polite" className="flex min-w-0 items-center gap-2">
        {props.compacting ? (
          <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin text-neutral-600" />
        ) : props.nearLimit ? (
          <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-neutral-600" />
        ) : null}
        <span>{statusText}</span>
      </span>
      {(props.compacting || (props.nearLimit && props.canCompact)) && (
        <button
          type="button"
          onClick={props.compacting ? props.onCancel : props.onCompact}
          className={`shrink-0 text-neutral-500 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-800 ${props.compacting ? "" : "ml-auto"}`}
        >
          {props.compacting ? "Cancel" : "Compact context"}
        </button>
      )}
    </div>
  );
}
