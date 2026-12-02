export interface TurnRetryState {
  attempt: number;
  message: string;
  nextAt: number;
}

export type TurnPhase =
  | { status: "idle" }
  | { status: "thinking" }
  | { status: "working" }
  | { status: "retrying"; attempt: number; message: string; nextAt: number }
  | { status: "failed"; message: string }
  | { status: "interrupted" };

export interface TurnPhaseView {
  live: boolean;
  retrying: boolean;
  hideCopy: boolean;
  showRetry: boolean;
  showError: boolean;
}

export function deriveTurnPhase(input: {
  isStreaming: boolean;
  isThinking: boolean;
  hasVisibleText: boolean;
  retry?: TurnRetryState | null;
  generationStatus?: "stopped" | "error";
  error?: string | null;
}): TurnPhase {
  if (input.retry) {
    return {
      status: "retrying",
      attempt: input.retry.attempt,
      message: input.retry.message,
      nextAt: input.retry.nextAt,
    };
  }
  if (input.isStreaming || input.isThinking) {
    return input.hasVisibleText ? { status: "working" } : { status: "thinking" };
  }
  if (input.generationStatus === "error" || input.error) {
    return { status: "failed", message: input.error || "Request failed." };
  }
  if (input.generationStatus === "stopped") {
    return { status: "interrupted" };
  }
  return { status: "idle" };
}

export function viewTurnPhase(state: TurnPhase): TurnPhaseView {
  const live = state.status === "thinking" || state.status === "working";
  const retrying = state.status === "retrying";
  return {
    live,
    retrying,
    hideCopy: live || retrying,
    showRetry: retrying,
    showError: state.status === "failed",
  };
}
