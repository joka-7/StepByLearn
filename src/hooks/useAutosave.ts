import { useCallback, useEffect, useRef } from "react";

const PAUSE_MS = 800;

interface Autosave {
  /** Save this value once the learner pauses. */
  queue: (value: string) => void;
  /** Save what is waiting now. */
  flush: () => void;
}

/**
 * Saves typed text without a button: after a pause, and at once when the field goes away or the app
 * is hidden (on a phone it may never come back).
 */
export function useAutosave(save: (value: string) => void): Autosave {
  const waiting = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  }, [save]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const value = waiting.current;
    if (value === null) return;
    waiting.current = null;
    latestSave.current(value);
  }, []);

  const queue = useCallback(
    (value: string) => {
      waiting.current = value;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, PAUSE_MS);
    },
    [flush],
  );

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flush();
    };
  }, [flush]);

  return { queue, flush };
}
