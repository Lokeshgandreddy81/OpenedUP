export interface PhaseLease {
  signal: AbortSignal;
  budgetMs: number;
  remainingMs: () => number;
  didPhaseTimeout: () => boolean;
  dispose: () => void;
}

export class SwarmBudgetClock {
  private readonly requestDeadlineMs: number;
  private readonly preSynthesisDeadlineMs: number;

  constructor(
    private readonly now: () => number = Date.now,
    private readonly totalBudgetMs = 90_000,
    private readonly synthesisReserveMs = 25_000,
    startedAtMs = now()
  ) {
    this.requestDeadlineMs = startedAtMs + totalBudgetMs;
    this.preSynthesisDeadlineMs = this.requestDeadlineMs - synthesisReserveMs;
  }

  remainingPreSynthesisMs(): number {
    return Math.max(0, this.preSynthesisDeadlineMs - this.now());
  }

  remainingTotalMs(): number {
    return Math.max(0, this.requestDeadlineMs - this.now());
  }

  leasePhase(
    parentSignal: AbortSignal | undefined,
    budgetMs: number,
    phaseName: string
  ): PhaseLease {
    const controller = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onParentAbort = () => controller.abort(parentSignal?.reason ?? "request_aborted");

    if (parentSignal?.aborted) {
      onParentAbort();
      return {
        signal: controller.signal,
        budgetMs: 0,
        remainingMs: () => 0,
        didPhaseTimeout: () => false,
        dispose: () => undefined,
      };
    }

    parentSignal?.addEventListener("abort", onParentAbort, { once: true });
    const effectiveMs = Math.max(0, budgetMs);
    const startedAt = this.now();
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort(`phase_timeout:${phaseName}`);
    }, effectiveMs);

    return {
      signal: controller.signal,
      budgetMs: effectiveMs,
      remainingMs: () => Math.max(0, effectiveMs - (this.now() - startedAt)),
      didPhaseTimeout: () => timedOut,
      dispose: () => {
        if (timer !== undefined) clearTimeout(timer);
        parentSignal?.removeEventListener("abort", onParentAbort);
      },
    };
  }
}

export function runWithPhaseLease<T>(work: Promise<T>, lease: PhaseLease): Promise<T> {
  if (lease.signal.aborted) {
    void work.catch(() => undefined);
    return Promise.reject(phaseAbortError(lease.signal));
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(phaseAbortError(lease.signal));
    lease.signal.addEventListener("abort", onAbort, { once: true });
    work.then(resolve, reject).finally(() => lease.signal.removeEventListener("abort", onAbort));
  });
}

function phaseAbortError(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) return signal.reason;
  const error = new Error(typeof signal.reason === "string" ? signal.reason : "Phase aborted");
  error.name = "AbortError";
  return error;
}
