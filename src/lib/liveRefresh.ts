// === Types

export interface LiveRefreshEnvironment {
  every: (intervalMs: number, tick: () => void) => () => void;
  isVisible: () => boolean;
  now: () => number;
  /** Calls the listener when the page comes back into view. */
  onReturn: (listener: () => void) => () => void;
}

export interface LiveRefreshOptions {
  intervalMs: number;
  /** Coming back to the tab twice in a row should not reload twice. */
  minGapMs: number;
}

// === Scheduling

/**
 * Runs `refresh` every `intervalMs` while the page is visible, and as soon as the
 * person comes back to it. A run still in flight is never started again, and hidden
 * tabs never ask, so an idle tab costs the backend nothing.
 */
export function startLiveRefresh(
  refresh: () => void | Promise<void>,
  options: LiveRefreshOptions,
  environment: LiveRefreshEnvironment,
): () => void {
  // The screen has just loaded its data, so the first check waits a full gap
  let lastRun = environment.now();
  let inFlight = false;
  let stopped = false;

  const trigger = (): void => {
    if (
      stopped ||
      inFlight ||
      !environment.isVisible() ||
      environment.now() - lastRun < options.minGapMs
    ) {
      return;
    }

    inFlight = true;
    lastRun = environment.now();
    void Promise.resolve()
      .then(refresh)
      .catch(() => undefined)
      .finally(() => {
        inFlight = false;
      });
  };

  const stopTimer = environment.every(options.intervalMs, trigger);
  const stopReturn = environment.onReturn(trigger);

  return () => {
    stopped = true;
    stopTimer();
    stopReturn();
  };
}
