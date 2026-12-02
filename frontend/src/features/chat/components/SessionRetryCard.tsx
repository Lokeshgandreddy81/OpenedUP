import React, { useEffect, useState } from "react";
import { AlertTriangle, Square } from "lucide-react";
import type { TurnRetryState } from "../state/turnPhase";

interface SessionRetryCardProps {
  retry: TurnRetryState;
  onCancel?: () => void;
}

export const SessionRetryCard: React.FC<SessionRetryCardProps> = ({ retry, onCancel }) => {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.round((retry.nextAt - Date.now()) / 1000))
  );

  useEffect(() => {
    const update = () => {
      setSecondsLeft(Math.max(0, Math.round((retry.nextAt - Date.now()) / 1000)));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [retry.nextAt]);

  const truncatedMessage =
    retry.message.length > 80 ? `${retry.message.slice(0, 80)}…` : retry.message;

  const countdownLabel =
    secondsLeft > 0
      ? `Retrying (attempt ${retry.attempt}) in ${secondsLeft}s…`
      : `Retrying (attempt ${retry.attempt}) now…`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-2 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" strokeWidth={2} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate font-medium text-amber-950" title={retry.message}>
            {truncatedMessage}
          </p>
          <p className="animate-pulse text-[11px] font-medium text-amber-700 tabular-nums">
            {countdownLabel}
          </p>
        </div>
      </div>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-100"
          aria-label="Cancel retry"
        >
          <Square size={10} className="fill-current" />
          Stop
        </button>
      )}
    </div>
  );
};
