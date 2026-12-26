export type Poller = {
  start(load: (signal: AbortSignal) => Promise<void>): void;
  stop(): void;
  visibilityChanged(): void;
  /** Suspends polling while a change is being sent. The returned function resumes it with an immediate fetch. */
  hold(): () => void;
};

/** Fetches periodically while the page is visible, with at most one request in flight. */
export function createPoller(isVisible: () => boolean, intervalMs = 5000, timeoutMs = 10_000): Poller {
  let load: ((signal: AbortSignal) => Promise<void>) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;
  let holds = 0;

  function cancel() {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
  }

  function schedule(delay: number) {
    clearTimeout(timer);
    if (load && !holds && isVisible()) timer = setTimeout(() => void run(), delay);
  }

  async function run() {
    if (!load || holds || request || !isVisible()) return;
    const controller = (request = new AbortController());
    try {
      await load(AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]));
    } catch {
      // The next tick tries again.
    }
    // A cancelled request no longer owns the schedule.
    if (request !== controller) return;
    request = undefined;
    schedule(intervalMs);
  }

  return {
    start(next) {
      load = next;
      schedule(intervalMs);
    },
    stop() {
      load = undefined;
      cancel();
    },
    visibilityChanged() {
      if (!isVisible()) return cancel();
      clearTimeout(timer);
      void run();
    },
    hold() {
      holds += 1;
      cancel();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        holds -= 1;
        schedule(0);
      };
    }
  };
}
