"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { createPoller } from "../lib/polling";

/** Calls `load` every 5 s while enabled and the tab is visible. Returns `hold`, to suspend it during a change. */
export function usePolling(load: (signal: AbortSignal) => Promise<void>, enabled: boolean): () => () => void {
  const latest = useEffectEvent(load);
  const [poller] = useState(() => createPoller(() => document.visibilityState === "visible"));

  useEffect(() => {
    if (!enabled) return;
    const onVisibilityChange = () => poller.visibilityChanged();
    document.addEventListener("visibilitychange", onVisibilityChange);
    poller.start((signal) => latest(signal));
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      poller.stop();
    };
  }, [enabled, poller]);

  return poller.hold;
}
