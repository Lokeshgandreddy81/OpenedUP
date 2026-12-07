import React from "react";

interface SubagentProgressIndicatorProps {
  testId?: string;
}

const RADAR_LOOP_SECONDS = 1.8;
const RADAR_DOTS = Array.from({ length: 25 }, (_, index) => {
  const gx = (index % 5) - 2;
  const gy = Math.floor(index / 5) - 2;
  const steady = gx === 0 && gy === 0;
  const phase = steady ? 0 : (Math.atan2(gx, -gy) / (2 * Math.PI) + 1) % 1;
  return {
    key: `${gx}_${gy}`,
    x: 7 + gx * 3,
    y: 7 + gy * 3,
    steady,
    delay: `${(-RADAR_LOOP_SECONDS * phase).toFixed(3)}s`,
  };
});

/** OpenCode Soft Radar 5x5 dot-matrix spinner for subagent rows, chips, and delegating cards. */
export function SubagentProgressIndicator({ testId }: SubagentProgressIndicatorProps) {
  return (
    <svg
      aria-hidden="true"
      data-testid={testId}
      data-component="session-progress-indicator-v2"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      className="opencode-radar-spinner shrink-0 text-[var(--text-muted,#808080)]"
    >
      {RADAR_DOTS.map((dot) => (
        <rect
          key={dot.key}
          x={dot.x}
          y={dot.y}
          width="2"
          height="2"
          rx="0.6"
          className={dot.steady ? "opencode-radar-dot-steady" : "opencode-radar-dot"}
          style={dot.steady ? undefined : { animationDelay: dot.delay }}
        />
      ))}
    </svg>
  );
}
