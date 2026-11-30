import React from "react";
import { LoaderCircle } from "lucide-react";

interface SubagentProgressIndicatorProps {
  testId?: string;
}

/** Shared active state for subagent task rows, activity chips, and previews. */
export function SubagentProgressIndicator({ testId }: SubagentProgressIndicatorProps) {
  return (
    <LoaderCircle
      aria-hidden="true"
      data-testid={testId}
      size={16}
      strokeWidth={1.75}
      className="shrink-0 animate-spin text-neutral-500 motion-reduce:animate-none"
    />
  );
}
