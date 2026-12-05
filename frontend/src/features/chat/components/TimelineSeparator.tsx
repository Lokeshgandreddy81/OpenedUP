import React from "react";

interface TimelineSeparatorProps {
  label: string;
  value?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  testId?: string;
}

/**
 * Centered split-hairline divider matching OpenCode's TimelineSeparator
 * for model switches, interrupted turns, and compacted checkpoints.
 */
export const TimelineSeparator: React.FC<TimelineSeparatorProps> = ({
  label,
  value,
  icon,
  action,
  testId,
}) => {
  return (
    <div
      data-testid={testId}
      role="separator"
      className="flex h-8 w-full items-center gap-3 text-[var(--text-muted,#808080)] select-none"
    >
      <span
        className="h-px min-w-0 flex-1 bg-[var(--border-weak,rgba(0,0,0,0.08))]"
        aria-hidden="true"
      />
      <span className="flex shrink-0 items-center justify-center gap-1.5 text-[13px] font-[440] leading-5 tracking-[-0.04px] whitespace-nowrap">
        {icon}
        <span className="truncate">{label}</span>
        {value && (
          <span className="truncate text-[var(--text-weak,#5c5c5c)]" title={value}>
            {value}
          </span>
        )}
        {action}
      </span>
      <span
        className="h-px min-w-0 flex-1 bg-[var(--border-weak,rgba(0,0,0,0.08))]"
        aria-hidden="true"
      />
    </div>
  );
};
