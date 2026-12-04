import React from "react";
import { CircleAlert } from "lucide-react";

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
  if (props.temporary || props.compacting || !props.nearLimit || !props.canCompact) return null;

  return (
    <div
      data-testid="context-compaction-controls"
      className="mx-auto mb-2 flex min-h-8 w-full items-center gap-2 px-2 py-1 text-sm text-neutral-600"
    >
      <span role="status" aria-live="polite" className="flex min-w-0 items-center gap-2">
        <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-neutral-600" />
        <span>Context is getting close to its limit</span>
      </span>
      <button
        type="button"
        onClick={props.onCompact}
        className="ml-auto shrink-0 text-neutral-500 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-800"
      >
        Compact context
      </button>
    </div>
  );
}
