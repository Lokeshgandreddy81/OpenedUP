import React from "react";

interface SubagentProgressIndicatorProps {
  testId?: string;
}

/** Shared active state for subagent task rows, activity chips, and previews. */
export function SubagentProgressIndicator({ testId }: SubagentProgressIndicatorProps) {
  return (
    <span
      aria-hidden="true"
      data-testid={testId}
      className="subagent-matrix-indicator !h-4 !w-4 shrink-0 place-content-center text-neutral-500"
    >
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} aria-hidden="true" style={{ animationDelay: `${index * 70}ms` }} />
      ))}
    </span>
  );
}
