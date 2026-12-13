"use client";

import { useEffect, useRef } from "react";
import {
  startLiveRefresh,
  type LiveRefreshEnvironment,
} from "@/lib/liveRefresh";

// === Types

export interface LiveRefreshSettings {
  enabled?: boolean;
  intervalMs?: number;
}

// === Constants

const DEFAULT_INTERVAL_MS = 30000;
const MIN_GAP_MS = 5000;

// === Helpers

function browserEnvironment(): LiveRefreshEnvironment {
  return {
    every: (intervalMs, tick) => {
      const timer = window.setInterval(tick, intervalMs);
      return () => window.clearInterval(timer);
    },
    isVisible: () => document.visibilityState === "visible",
    now: () => Date.now(),
    onReturn: (listener) => {
      const onVisibility = (): void => {
        if (document.visibilityState === "visible") listener();
      };

      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("focus", listener);

      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("focus", listener);
      };
    },
  };
}

// === Hook

/**
 * Keeps a screen current without a page reload: `refresh` runs every so often while
 * the tab is in view, and again when the person comes back to it. It should load
 * quietly, with no spinner, and keep what is shown if the check fails.
 */
export function useLiveRefresh(
  refresh: () => void | Promise<void>,
  {
    enabled = true,
    intervalMs = DEFAULT_INTERVAL_MS,
  }: LiveRefreshSettings = {},
): void {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    if (!enabled) return;

    return startLiveRefresh(
      () => refreshRef.current(),
      { intervalMs, minGapMs: MIN_GAP_MS },
      browserEnvironment(),
    );
  }, [enabled, intervalMs]);
}
