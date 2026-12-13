import { describe, expect, it } from "vitest";
import {
  startLiveRefresh,
  type LiveRefreshEnvironment,
} from "@/lib/liveRefresh";

interface FakeEnvironment extends LiveRefreshEnvironment {
  advance: (ms: number) => void;
  comeBack: () => void;
  setVisible: (visible: boolean) => void;
}

function fakeEnvironment(): FakeEnvironment {
  let time = 0;
  let visible = true;
  let tick: (() => void) | null = null;
  let tickEvery = 0;
  let sinceTick = 0;
  let onReturn: (() => void) | null = null;

  return {
    advance: (ms) => {
      for (let step = 0; step < ms; step += 1000) {
        time += 1000;
        sinceTick += 1000;

        if (tick && sinceTick >= tickEvery) {
          sinceTick = 0;
          tick();
        }
      }
    },
    comeBack: () => onReturn?.(),
    every: (intervalMs, next) => {
      tick = next;
      tickEvery = intervalMs;
      return () => {
        tick = null;
      };
    },
    isVisible: () => visible,
    now: () => time,
    onReturn: (listener) => {
      onReturn = listener;
      return () => {
        onReturn = null;
      };
    },
    setVisible: (next) => {
      visible = next;
    },
  };
}

const flush = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0));

describe("startLiveRefresh", () => {
  it("refreshes on the interval while the page is visible", async () => {
    const environment = fakeEnvironment();
    let runs = 0;
    startLiveRefresh(
      () => void runs++,
      { intervalMs: 30000, minGapMs: 5000 },
      environment,
    );

    environment.advance(30000);
    await flush();
    environment.advance(30000);
    await flush();

    expect(runs).toBe(2);
  });

  it("never asks while the tab is hidden", async () => {
    const environment = fakeEnvironment();
    let runs = 0;
    startLiveRefresh(
      () => void runs++,
      { intervalMs: 30000, minGapMs: 5000 },
      environment,
    );

    environment.setVisible(false);
    environment.advance(120000);
    await flush();

    expect(runs).toBe(0);
  });

  it("refreshes when the person comes back, but not twice in a row", async () => {
    const environment = fakeEnvironment();
    let runs = 0;
    startLiveRefresh(
      () => void runs++,
      { intervalMs: 30000, minGapMs: 5000 },
      environment,
    );

    environment.advance(10000);
    environment.comeBack();
    await flush();
    environment.comeBack();
    await flush();

    expect(runs).toBe(1);
  });

  it("does not start a refresh while one is still running", async () => {
    const environment = fakeEnvironment();
    let runs = 0;
    let finish: () => void = () => undefined;
    startLiveRefresh(
      () => {
        runs++;
        return new Promise<void>((resolve) => {
          finish = resolve;
        });
      },
      { intervalMs: 10000, minGapMs: 5000 },
      environment,
    );

    environment.advance(10000);
    await flush();
    environment.advance(30000);
    await flush();
    expect(runs).toBe(1);

    finish();
    await flush();
    environment.advance(10000);
    await flush();
    expect(runs).toBe(2);
  });

  it("keeps going after a failed refresh and stops when told", async () => {
    const environment = fakeEnvironment();
    let runs = 0;
    const stop = startLiveRefresh(
      () => {
        runs++;
        throw new Error("offline");
      },
      { intervalMs: 10000, minGapMs: 5000 },
      environment,
    );

    environment.advance(10000);
    await flush();
    environment.advance(10000);
    await flush();
    stop();
    environment.advance(30000);
    environment.comeBack();
    await flush();

    expect(runs).toBe(2);
  });
});
